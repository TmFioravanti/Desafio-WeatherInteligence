import {
  Body,
  Controller,
  Get,
  Header,
  Post,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { WeatherService } from './service/weather.service';
import { CreateWeatherLogDto } from './dto/create-weather-log.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { IngestKeyGuard } from './guards/ingest-key.guard';

@Controller('weather')
export class WeatherController {
  constructor(private readonly weatherService: WeatherService) {}

  // Chamado pelo worker em Go; protegido pela chave de ingestão.
  @UseGuards(IngestKeyGuard)
  @Post('logs')
  create(@Body() dto: CreateWeatherLogDto) {
    return this.weatherService.create(dto);
  }

  // As rotas abaixo são usadas pelo painel e exigem login (JWT).
  @UseGuards(JwtAuthGuard)
  @Get('logs')
  findAll() {
    return this.weatherService.findAll();
  }

  @UseGuards(JwtAuthGuard)
  @Get('insights')
  getInsights() {
    return this.weatherService.getInsights();
  }

  @UseGuards(JwtAuthGuard)
  @Get('export/csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="weather-logs.csv"')
  exportCsv() {
    return this.weatherService.exportCsv();
  }

  @UseGuards(JwtAuthGuard)
  @Get('export/xlsx')
  @Header(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  @Header('Content-Disposition', 'attachment; filename="weather-logs.xlsx"')
  async exportXlsx() {
    return new StreamableFile(await this.weatherService.exportXlsx());
  }
}
