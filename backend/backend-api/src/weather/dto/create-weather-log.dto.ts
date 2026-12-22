import {
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsString,
  Max,
  Min,
} from 'class-validator';

// Formato que o worker envia para POST /weather/logs.
export class CreateWeatherLogDto {
  @IsDateString()
  timestamp: string;

  @IsString()
  @IsNotEmpty()
  city: string;

  @IsNumber()
  temperature: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  humidity: number;

  @IsNumber()
  @Min(0)
  windSpeed: number;

  @IsString()
  @IsNotEmpty()
  condition: string;
}
