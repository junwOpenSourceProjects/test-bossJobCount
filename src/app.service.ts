import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import puppeteer, { Page } from 'puppeteer';
import { In, Repository } from 'typeorm';
import { Job } from './entites/Job';

export interface SpiderParams {
  keyword?: string;
  city?: string;
  maxPages?: number;
  headless?: boolean;
}

export interface SpiderResult {
  keyword: string;
  city: string;
  pages: number;
  found: number;
  inserted: number;
  skipped: number;
}

export interface JobQuery {
  page?: number | string;
  pageSize?: number | string;
  keyword?: string;
  city?: string;
  company?: string;
}

interface RawJob {
  name: string;
  area: string;
  salary: string;
  link: string;
  company: string;
}

const DEFAULT_KEYWORD = 'java';
const DEFAULT_CITY = '101210100'; // 杭州
const MAX_CRAWL_PAGES = 50;
const MAX_PAGE_SIZE = 100;

@Injectable()
export class AppService {
  private readonly logger = new Logger(AppService.name);
  private crawling = false;

  constructor(
    @InjectRepository(Job)
    private readonly jobRepository: Repository<Job>,
  ) {}

  getHello(): string {
    return 'Hello World!';
  }

  /**
   * 抓取 Boss 直聘岗位数据（默认无头模式，仅显式 headless=false 时有界面）。
   * 支持 keyword/city/maxPages 参数，按 job.link 去重，重复抓取不会重复入库。
   */
  async startSpider(params: SpiderParams = {}): Promise<SpiderResult> {
    if (this.crawling) {
      throw new ConflictException('爬虫正在运行中，请稍后再试');
    }
    this.crawling = true;

    const keyword = (params.keyword || DEFAULT_KEYWORD).trim() || DEFAULT_KEYWORD;
    const city = (params.city || DEFAULT_CITY).trim() || DEFAULT_CITY;
    const maxPages = clampInt(params.maxPages, 0, MAX_CRAWL_PAGES, 0);
    const headless = params.headless !== false;

    let browser;
    try {
      browser = await puppeteer.launch({ headless });
      const page = await browser.newPage();
      await page.setViewport({ width: 1280, height: 900 });

      const searchUrl = (pageNo?: number) =>
        `https://www.zhipin.com/web/geek/job?query=${encodeURIComponent(keyword)}&city=${encodeURIComponent(city)}` +
        (pageNo ? `&page=${pageNo}` : '');

      await this.gotoWithRetry(page, searchUrl());
      await page.waitForSelector('.job-list-box', { timeout: 20000 });

      const totalPage = await page
        .$eval('.options-pages a:nth-last-child(2)', (el) => parseInt(el.textContent || '1', 10))
        .catch(() => 1);
      const pagesToCrawl = maxPages > 0 ? Math.min(Math.max(totalPage, 1), maxPages) : Math.max(totalPage, 1);

      const collected = new Map<string, RawJob>();

      for (let i = 1; i <= pagesToCrawl; i++) {
        if (i > 1) {
          await this.gotoWithRetry(page, searchUrl(i));
          await page.waitForSelector('.job-list-box', { timeout: 20000 });
        }
        const jobs = await page.$eval('.job-list-box', (el) => {
          const box = el as unknown as HTMLElement;
          return Array.from(box.querySelectorAll('.job-card-wrapper')).map((rawItem) => {
            const item = rawItem as HTMLElement;
            const q = (sel: string) => item.querySelector(sel)?.textContent?.trim() || '';
            return {
              name: q('.job-name'),
              area: q('.job-area'),
              salary: q('.salary'),
              link: (item.querySelector('a') as HTMLAnchorElement | null)?.href || '',
              company: q('.company-name'),
            };
          });
        });
        for (const job of jobs) {
          if (job.link) collected.set(job.link, job);
        }
        await sleep(500);
      }

      const rawJobs = Array.from(collected.values());
      const existingLinks = new Set<string>();
      const links = rawJobs.map((j) => j.link);
      for (let i = 0; i < links.length; i += 200) {
        const rows = await this.jobRepository.find({
          where: { link: In(links.slice(i, i + 200)) },
          select: { link: true },
        });
        rows.forEach((row) => existingLinks.add(row.link));
      }

      let inserted = 0;
      let skipped = 0;
      for (const raw of rawJobs) {
        if (existingLinks.has(raw.link)) {
          skipped++;
          continue;
        }
        try {
          await this.gotoWithRetry(page, raw.link);
          const desc = await page.$eval('.job-sec-text', (el) => el.textContent?.trim() || '').catch(() => '');
          const job = new Job();
          job.name = raw.name.slice(0, 30);
          job.area = raw.area.slice(0, 20);
          job.salary = raw.salary.slice(0, 10);
          job.link = raw.link;
          job.company = raw.company.slice(0, 30);
          job.desc = desc;
          await this.jobRepository.save(job);
          inserted++;
        } catch (e) {
          this.logger.warn(`抓取职位详情失败: ${raw.link} - ${(e as Error).message}`);
          skipped++;
        }
        await sleep(300);
      }

      return { keyword, city, pages: pagesToCrawl, found: rawJobs.length, inserted, skipped };
    } finally {
      this.crawling = false;
      if (browser) await browser.close();
    }
  }

  async listJobs(query: JobQuery = {}) {
    const page = clampInt(query.page, 1, 100000, 1);
    const pageSize = clampInt(query.pageSize, 1, MAX_PAGE_SIZE, 20);

    const qb = this.jobRepository
      .createQueryBuilder('job')
      .orderBy('job.id', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize);

    if (query.keyword) {
      qb.andWhere('(job.name LIKE :kw OR job.company LIKE :kw OR job.area LIKE :kw)', { kw: `%${query.keyword}%` });
    }
    if (query.city) {
      qb.andWhere('job.area LIKE :city', { city: `%${query.city}%` });
    }
    if (query.company) {
      qb.andWhere('job.company LIKE :company', { company: `%${query.company}%` });
    }

    const [items, total] = await qb.getManyAndCount();
    return { items, total, page, pageSize };
  }

  async getStats() {
    const total = await this.jobRepository.count();

    const companyRow = await this.jobRepository
      .createQueryBuilder('job')
      .select('COUNT(DISTINCT job.company)', 'cnt')
      .getRawOne<{ cnt: string }>();
    const companyCount = Number(companyRow?.cnt || 0);

    const cityRows = await this.jobRepository
      .createQueryBuilder('job')
      .select('job.area', 'city')
      .addSelect('COUNT(*)', 'cnt')
      .groupBy('job.area')
      .orderBy('cnt', 'DESC')
      .limit(10)
      .getRawMany<{ city: string; cnt: string }>();
    const cities = cityRows.map((row) => ({
      city: row.city || '未知',
      count: Number(row.cnt),
      percent: total > 0 ? Math.round((Number(row.cnt) / total) * 1000) / 10 : 0,
    }));

    const salaries = await this.jobRepository
      .createQueryBuilder('job')
      .select('job.salary', 'salary')
      .getRawMany<{ salary: string }>();
    const bucketDefs = [
      { range: '<10', min: 0, max: 10 },
      { range: '10-20', min: 10, max: 20 },
      { range: '20-30', min: 20, max: 30 },
      { range: '30-50', min: 30, max: 50 },
      { range: '>50', min: 50, max: Number.POSITIVE_INFINITY },
    ];
    const salaryBuckets = bucketDefs.map((b) => ({ range: b.range, count: 0 }));
    let salarySum = 0;
    let salaryCount = 0;
    for (const row of salaries) {
      const mid = parseSalaryMidpointK(row.salary);
      if (mid === null) continue;
      salarySum += mid;
      salaryCount++;
      const idx = bucketDefs.findIndex((b) => mid >= b.min && mid < b.max);
      if (idx >= 0) salaryBuckets[idx].count++;
    }
    const avgSalaryK = salaryCount > 0 ? Math.round((salarySum / salaryCount) * 10) / 10 : 0;

    const trend = await this.last7DaysTrend();

    return { total, companyCount, avgSalaryK, cities, salaryBuckets, trend };
  }

  private async last7DaysTrend(): Promise<{ date: string; count: number }[]> {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 6);

    const rows = await this.jobRepository
      .createQueryBuilder('job')
      .select("DATE_FORMAT(job.created_at, '%Y-%m-%d')", 'date')
      .addSelect('COUNT(*)', 'cnt')
      .where('job.created_at >= :start', { start })
      .groupBy('date')
      .getRawMany<{ date: string; cnt: string }>();
    const counts = new Map(rows.map((r) => [r.date, Number(r.cnt)]));

    const trend: { date: string; count: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      trend.push({ date: key.slice(5), count: counts.get(key) || 0 });
    }
    return trend;
  }

  private async gotoWithRetry(page: Page, url: string, retries = 1): Promise<void> {
    let lastError: unknown;
    for (let i = 0; i <= retries; i++) {
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
        return;
      } catch (e) {
        lastError = e;
        if (i < retries) await sleep(1000);
      }
    }
    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(Math.trunc(n), min), max);
}

/** 解析 "35-55K" / "300-400/天" / "50-80K·16薪" 等薪资为月薪中值（K/月），无法解析返回 null */
export function parseSalaryMidpointK(salary: string): number | null {
  if (!salary) return null;
  const text = salary.replace(/,/g, '').trim();
  const perDay = text.includes('/天') || text.includes('元/天');
  const nums = text.match(/\d+(\.\d+)?/g);
  if (!nums || nums.length === 0) return null;
  const values = nums.map(Number);
  let monthlyK: number;
  if (values.length >= 2) {
    monthlyK = (values[0] + values[1]) / 2;
  } else {
    monthlyK = values[0];
  }
  if (perDay) {
    monthlyK = (monthlyK * 21) / 1000;
  } else if (!/[kK]/.test(text) && monthlyK >= 1000) {
    monthlyK = monthlyK / 1000;
  }
  return Math.round(monthlyK * 10) / 10;
}
