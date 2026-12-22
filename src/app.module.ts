/*
 * @Author: junw wo1261931780@gmail.com
 * @Date: 2024-05-06 14:29:32
 * @LastEditors: junw wo1261931780@gmail.com
 * @LastEditTime: 2024-05-06 14:30:45
 * @FilePath: \undefinedc:\Users\junw\Desktop\boss-jd-spider\src\app.module.ts
 * @Description: 1111
 *
 * Copyright (c) 2024 by ${git_name_email}, All Rights Reserved.
 */
import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Job } from './entites/Job';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: "mysql",
      host: process.env.DB_HOST || "localhost",
      port: Number(process.env.DB_PORT || 4306),
      username: process.env.DB_USER || "root",
      password: process.env.DB_PASS !== undefined ? process.env.DB_PASS : "guang",
      database: process.env.DB_NAME || "boss-spider",
      synchronize: process.env.DB_SYNCHRONIZE !== 'false',
      logging: process.env.DB_LOGGING === 'true',
      entities: [Job],
      poolSize: 10,
      extra: {
          authPlugin: 'sha256_password',
      }
    })
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
