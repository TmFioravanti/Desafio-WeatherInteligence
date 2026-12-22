package main

import (
	"bytes"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"time"

	amqp "github.com/rabbitmq/amqp091-go"
)

// Mensagem publicada pelo produtor em Python.
type WeatherMessage struct {
	Timestamp   string  `json:"timestamp"`
	City        string  `json:"city"`
	Temperature float64 `json:"temperature"`
	Humidity    float64 `json:"humidity"`
	WindSpeed   float64 `json:"wind_speed"`
	Condition   string  `json:"condition"`
}

// Formato esperado pela API em POST /weather/logs.
type WeatherLog struct {
	Timestamp   string  `json:"timestamp"`
	City        string  `json:"city"`
	Temperature float64 `json:"temperature"`
	Humidity    float64 `json:"humidity"`
	WindSpeed   float64 `json:"windSpeed"`
	Condition   string  `json:"condition"`
}

func mustEnv(name string) string {
	value := os.Getenv(name)
	if value == "" {
		log.Fatalf("[Go] Variável de ambiente %s não definida", name)
	}
	return value
}

// Tenta conectar algumas vezes, porque o RabbitMQ pode demorar a ficar pronto.
func connect(url string) *amqp.Connection {
	for attempt := 1; attempt <= 10; attempt++ {
		conn, err := amqp.Dial(url)
		if err == nil {
			return conn
		}
		log.Printf("[Go] RabbitMQ indisponível (tentativa %d/10): %v", attempt, err)
		time.Sleep(3 * time.Second)
	}
	log.Fatal("[Go] Não foi possível conectar ao RabbitMQ")
	return nil
}

func main() {
	rabbitURL := mustEnv("RABBITMQ_URL")
	queueName := mustEnv("RABBITMQ_QUEUE")
	apiURL := mustEnv("API_BASE_URL") + "/weather/logs"
	ingestKey := mustEnv("INGEST_API_KEY")
	client := &http.Client{Timeout: 10 * time.Second}

	conn := connect(rabbitURL)
	defer conn.Close()

	ch, err := conn.Channel()
	if err != nil {
		log.Fatal("[Go] Erro ao abrir canal:", err)
	}
	defer ch.Close()

	// Declara a fila com as mesmas opções do produtor, para não depender
	// de qual serviço sobe primeiro.
	if _, err := ch.QueueDeclare(queueName, true, false, false, false, nil); err != nil {
		log.Fatal("[Go] Erro ao declarar fila:", err)
	}
	// Processa uma mensagem por vez.
	if err := ch.Qos(1, 0, false); err != nil {
		log.Fatal("[Go] Erro ao configurar QoS:", err)
	}

	msgs, err := ch.Consume(queueName, "", false, false, false, false, nil)
	if err != nil {
		log.Fatal("[Go] Erro ao consumir fila:", err)
	}

	log.Println("[Go] Worker iniciado. Aguardando mensagens...")
	for msg := range msgs {
		var payload WeatherMessage
		if err := json.Unmarshal(msg.Body, &payload); err != nil {
			log.Println("[Go] Mensagem inválida, descartada:", err)
			msg.Nack(false, false)
			continue
		}

		body, _ := json.Marshal(WeatherLog(payload))
		req, _ := http.NewRequest(http.MethodPost, apiURL, bytes.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Ingest-Key", ingestKey)

		resp, err := client.Do(req)
		if err != nil {
			// API fora do ar: devolve a mensagem para a fila e tenta de novo.
			log.Println("[Go] Erro ao enviar para a API, nova tentativa:", err)
			time.Sleep(2 * time.Second)
			msg.Nack(false, true)
			continue
		}
		resp.Body.Close()

		switch {
		case resp.StatusCode < 300:
			msg.Ack(false)
			log.Println("[Go] Registro enviado para a API.")
		case resp.StatusCode < 500:
			// Erro do lado do pedido (dados ou chave inválidos): repetir não resolve.
			log.Println("[Go] API recusou a mensagem, descartada. Status:", resp.StatusCode)
			msg.Nack(false, false)
		default:
			log.Println("[Go] API com erro, nova tentativa. Status:", resp.StatusCode)
			time.Sleep(2 * time.Second)
			msg.Nack(false, true)
		}
	}
}
