import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { InjectModel } from '@nestjs/mongoose';
import { User } from './schemas/user.schema';
import { Model } from 'mongoose';

@Injectable()
export class AdminSeeder implements OnModuleInit {
  private readonly logger = new Logger(AdminSeeder.name);

  constructor(@InjectModel(User.name) private userModel: Model<User>) {}

  async onModuleInit() {
    const email = process.env.DEFAULT_ADMIN_EMAIL || 'admin@example.com';
    const password = process.env.DEFAULT_ADMIN_PASSWORD;
    if (!password) {
      this.logger.warn(
        'DEFAULT_ADMIN_PASSWORD não definida: o admin padrão não foi criado.',
      );
      return;
    }

    const existing = await this.userModel.findOne({ email }).exec();
    if (existing) {
      this.logger.log(`Admin padrão já existe (${email}).`);
      return;
    }

    const hash = await bcrypt.hash(password, 10);

    await this.userModel.create({
      name: 'Administrador',
      email,
      passwordHash: hash,
      role: 'admin',
    });

    // Nunca registrar a senha em log.
    this.logger.log(`Admin padrão criado: ${email}`);
  }
}
