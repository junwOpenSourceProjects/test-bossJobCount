import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { AppService, JobQuery, SpiderParams } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  /** 岗位列表（分页 + 关键词/城市/公司筛选） */
  @Get('api/jobs')
  listJobs(@Query() query: JobQuery) {
    return this.appService.listJobs(query);
  }

  /** 看板统计数据 */
  @Get('api/stats')
  getStats() {
    return this.appService.getStats();
  }

  /** 启动爬虫（支持 keyword/city/maxPages/headless 参数） */
  @Post('api/spider/start')
  startSpider(@Body() body: SpiderParams) {
    return this.appService.startSpider(body || {});
  }

  /** 兼容旧接口：按默认参数启动爬虫 */
  @Get('start-spider')
  startSpiderLegacy() {
    return this.appService.startSpider();
  }
}
