import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { ValidationPipe } from '@nestjs/common';

try {
  process.loadEnvFile();
} catch {
  // If .env file does not exist, ignore
}

export function configureShutdownHooks(app: NestExpressApplication): void {
  app.enableShutdownHooks();
}

export async function bootstrap() {
  // rawBody: webhook signatures (Messenger, Zalo) are computed on the exact bytes.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
  });
  configureShutdownHooks(app);
  app.useBodyParser('json', { limit: '1mb' });
  app.enableCors();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  const config = new DocumentBuilder()
    .setTitle('FlowPilot API')
    .setDescription('The FlowPilot backend API description')
    .setVersion('1.0')
    .build();
  const documentFactory = () => SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, documentFactory);

  await app.listen(process.env.PORT ?? 8080);
}

if (require.main === module) {
  bootstrap().catch((err) => console.error(err));
}
