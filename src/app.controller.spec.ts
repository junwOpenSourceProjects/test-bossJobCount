import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;
  let appService: Record<string, jest.Mock>;

  beforeEach(async () => {
    appService = {
      getHello: jest.fn().mockReturnValue('Hello World!'),
      listJobs: jest.fn(),
      getStats: jest.fn(),
      startSpider: jest.fn(),
    };
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [{ provide: AppService, useValue: appService }],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toBe('Hello World!');
    });
  });

  describe('api delegation', () => {
    it('delegates GET /api/jobs with query', async () => {
      const query = { page: 2, pageSize: 10, keyword: 'java' };
      appService.listJobs.mockResolvedValue({ items: [], total: 0 });
      await appController.listJobs(query);
      expect(appService.listJobs).toHaveBeenCalledWith(query);
    });

    it('delegates GET /api/stats', async () => {
      appService.getStats.mockResolvedValue({ total: 0 });
      await appController.getStats();
      expect(appService.getStats).toHaveBeenCalled();
    });

    it('delegates POST /api/spider/start with body params', async () => {
      const body = { keyword: '前端', city: '101010100', maxPages: 3, headless: false };
      appService.startSpider.mockResolvedValue({ inserted: 0 });
      await appController.startSpider(body);
      expect(appService.startSpider).toHaveBeenCalledWith(body);
    });

    it('delegates legacy GET /start-spider with defaults', async () => {
      appService.startSpider.mockResolvedValue({ inserted: 0 });
      await appController.startSpiderLegacy();
      expect(appService.startSpider).toHaveBeenCalledWith();
    });
  });
});
