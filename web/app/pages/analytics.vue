<script setup lang="ts">
definePageMeta({
  layout: 'default',
})

interface StatsResponse {
  total: number
  companyCount: number
  avgSalaryK: number
  cities: { city: string; count: number; percent: number }[]
  salaryBuckets: { range: string; count: number }[]
  trend: { date: string; count: number }[]
}

const { data: stats, pending } = await useFetch<StatsResponse>('/api/stats')

const cityData = computed(() => stats.value?.cities ?? [])
const trend = computed(() => stats.value?.trend ?? [])
const salaryBuckets = computed(() => stats.value?.salaryBuckets ?? [])
const maxCityCount = computed(() => Math.max(1, ...cityData.value.map((c) => c.count)))
const maxTrendCount = computed(() => Math.max(1, ...trend.value.map((t) => t.count)))
const maxBucketCount = computed(() => Math.max(1, ...salaryBuckets.value.map((b) => b.count)))
</script>

<template>
  <div class="p-6 space-y-6">
    <div>
      <h1 class="text-2xl font-bold">数据分析</h1>
      <p class="text-muted mt-1">招聘市场多维度数据洞察</p>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <UCard>
        <template #header>
          <h3 class="font-semibold">城市岗位数对比</h3>
        </template>
        <div v-if="cityData.length" class="space-y-3">
          <div v-for="item in cityData" :key="item.city" class="space-y-1">
            <div class="flex justify-between text-sm">
              <span>{{ item.city }}</span>
              <span class="text-muted">{{ item.count.toLocaleString() }}</span>
            </div>
            <UProgress :value="(item.count / maxCityCount) * 100" :max="100" />
          </div>
        </div>
        <p v-else class="text-sm text-muted">{{ pending ? '加载中…' : '暂无数据' }}</p>
      </UCard>

      <UCard>
        <template #header>
          <h3 class="font-semibold">近 7 日岗位入库趋势</h3>
        </template>
        <div class="space-y-3">
          <div v-for="item in trend" :key="item.date" class="space-y-1">
            <div class="flex justify-between text-sm">
              <span>{{ item.date }}</span>
              <span class="text-muted">{{ item.count.toLocaleString() }}</span>
            </div>
            <UProgress
              :value="(item.count / maxTrendCount) * 100"
              :max="100"
              :color="item.count >= maxTrendCount ? 'success' : 'primary'"
            />
          </div>
        </div>
      </UCard>
    </div>

    <UCard>
      <template #header>
        <h3 class="font-semibold">薪资区间分布（K/月）</h3>
      </template>
      <div class="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div v-for="bucket in salaryBuckets" :key="bucket.range" class="text-center p-4 rounded-lg bg-elevated">
          <div class="text-2xl font-bold text-primary">{{ bucket.count.toLocaleString() }}</div>
          <div class="text-sm text-muted mt-1">{{ bucket.range }}K</div>
          <UProgress class="mt-2" :value="(bucket.count / maxBucketCount) * 100" :max="100" />
        </div>
      </div>
    </UCard>
  </div>
</template>
