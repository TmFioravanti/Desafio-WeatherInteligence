import json
import os
import sys
import time
from datetime import datetime, timezone

import pika
import requests

RABBITMQ_HOST = os.getenv("RABBITMQ_HOST", "rabbitmq")
QUEUE_NAME = os.getenv("RABBITMQ_QUEUE", "weather_queue")
OPENWEATHER_API_KEY = os.getenv("OPENWEATHER_API_KEY")
CITY = os.getenv("CITY", "Rio de Janeiro")
INTERVAL_SECONDS = int(os.getenv("FETCH_INTERVAL_SECONDS", "300"))


def get_weather():
    """Busca o clima atual da cidade na OpenWeather."""
    url = "https://api.openweathermap.org/data/2.5/weather"
    params = {"q": CITY, "appid": OPENWEATHER_API_KEY, "units": "metric", "lang": "pt_br"}
    resp = requests.get(url, params=params, timeout=10)
    resp.raise_for_status()
    data = resp.json()
    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "city": CITY,
        "temperature": data["main"]["temp"],
        "humidity": data["main"]["humidity"],
        "wind_speed": data["wind"]["speed"],
        "condition": data["weather"][0]["description"],
    }


def connect():
    """Conecta ao RabbitMQ, tentando de novo enquanto ele inicia."""
    for attempt in range(1, 11):
        try:
            return pika.BlockingConnection(pika.ConnectionParameters(host=RABBITMQ_HOST))
        except pika.exceptions.AMQPConnectionError as error:
            print(f"[Python] RabbitMQ indisponível (tentativa {attempt}/10): {error}", flush=True)
            time.sleep(3)
    sys.exit("[Python] Não foi possível conectar ao RabbitMQ")


def main():
    if not OPENWEATHER_API_KEY or OPENWEATHER_API_KEY == "SUA_CHAVE":
        sys.exit("[Python] Defina OPENWEATHER_API_KEY no arquivo .env")

    connection = connect()
    channel = connection.channel()
    channel.queue_declare(queue=QUEUE_NAME, durable=True)

    while True:
        try:
            weather = get_weather()
            body = json.dumps(weather)
            channel.basic_publish(
                exchange="",
                routing_key=QUEUE_NAME,
                body=body,
                properties=pika.BasicProperties(delivery_mode=2),  # mensagem persistente
            )
            print("[Python] Enviado:", body, flush=True)
        except requests.RequestException as error:
            # Uma falha na OpenWeather não derruba o produtor: tenta no próximo ciclo.
            print("[Python] Erro ao consultar a OpenWeather:", error, flush=True)
        # connection.sleep mantém a conexão com o RabbitMQ viva durante a espera.
        connection.sleep(INTERVAL_SECONDS)


if __name__ == "__main__":
    main()
