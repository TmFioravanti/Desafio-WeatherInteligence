import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'weather-logs', timestamps: true })
export class WeatherLog extends Document {
  @Prop({ required: true })
  timestamp: Date;

  @Prop({ required: true })
  city: string;

  @Prop({ required: true })
  temperature: number;

  @Prop({ required: true })
  humidity: number;

  // O nome precisa ser igual ao que o worker em Go envia: "windSpeed".
  @Prop({ required: true })
  windSpeed: number;

  @Prop({ required: true })
  condition: string;
}

export const WeatherLogSchema = SchemaFactory.createForClass(WeatherLog);
WeatherLogSchema.index({ timestamp: -1 });
