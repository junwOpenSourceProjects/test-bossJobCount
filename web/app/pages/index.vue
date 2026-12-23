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

const { data: stats, refresh, pending } = await useFetch<StatsResponse>('/api/stats')

const starting = ref(false)
const message = ref('')
const isError = ref(false)

const statCards = computed(() => [
  {
    label: '岗位总数',
    value: (stats.value?.total ?? 0).toLocaleString(),
    icon: 'i-lucide-briefcase',
    change: `覆盖 ${stats.value?.cities?.length ?? 0} 个城市`,
  },
  {
    label: '在招公司',
    value: (stats.value?.companyCount ?? 0).toLocaleString(),
    icon: 'i-lucide-building',
    change: '按公司名去重',
  },
  {
    label: '平均薪资',
    value: `${stats.value?.avgSalaryK ?? 0}K`,
    icon: 'i-lucide-trending-up',
    change: '按薪资区间中值估算',
  },
  {
    label: '覆盖城市',
    value: String(stats.value?.cities?.length ?? 0),
    icon: 'i-lucide-map-pin',
    change: '城市分布 TOP 10',
  },
])

const topCities = computed(() => stats.value?.cities ?? [])

async function startSpider() {
  starting.value = true
  message.value = ''
  isError.value = false
  try {
    const res = await $fetch<{ keyword: string; found: number; inserted: number; skipped: number }>('/api/spider/start', {
      method: 'POST',
      body: {},
    })
    message.value = `爬虫完成（${res.keyword}）：找到 ${res.found} 条，新增 ${res.inserted} 条，跳过 ${res.skipped} 条`
    await refresh()
  } catch (e: unknown) {
    isError.value = true
    const err = e as { data?: { message?: string }; message?: string }
    message.value = `爬虫启动失败：${err?.data?.message || err?.message || '未知错误'}`
  } finally {
    starting.value = false
  }
}
</script>

<template>
  <div class="p-6 space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold">Boss 岗位数据总览</h1>
        <p class="text-muted mt-1">实时监控招聘市场动态</p>
      </div>
      <div class="flex gap-2">
        <UButton variant="outline" icon="i-lucide-refresh-cw" :loading="pending" @click="refresh()">刷新数据</UButton>
        <UButton icon="i-lucide-play" color="primary" :loading="starting" @click="startSpider">启动爬虫</UButton>
      </div>
    </div>

    <UAlert
      v-if="message"
      :color="isError ? 'error' : 'success'"
      :title="message"
      :icon="isError ? 'i-lucide-alert-circle' : 'i-lucide-check-circle'"
    />

    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <UCard v-for="stat in statCards" :key="stat.label">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-sm text-muted">{{ stat.label }}</p>
            <p class="text-2xl font-bold mt-1">{{ stat.value }}</p>
            <p class="text-xs text-muted mt-1">{{ stat.change }}</p>
          </div>
          <div class="size-12 rounded-lg bg-primary/10 flex items-center justify-center">
            <UIcon :name="stat.icon" class="size-6 text-primary" />
          </div>
        </div>
      </UCard>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <UCard class="lg:col-span-2">
        <template #header>
          <div class="flex items-center justify-between">
            <h3 class="font-semibold">城市岗位分布 TOP 5</h3>
            <UButton to="/analytics" variant="ghost" size="sm">详细分析</UButton>
          </div>
        </template>
        <div v-if="topCities.length" class="space-y-4">
          <div v-for="item in topCities.slice(0, 5)" :key="item.city" class="space-y-2">
            <div class="flex justify-between text-sm">
              <span class="font-medium">{{ item.city }}</span>
              <span class="text-muted">{{ item.count.toLocaleString() }} ({{ item.percent }}%)</span>
            </div>
            <UProgress :value="item.percent" :max="100" />
          </div>
        </div>
        <p v-else class="text-sm text-muted">暂无数据，点击「启动爬虫」抓取第一批岗位。</p>
      </UCard>

      <UCard>
        <template #header>
          <h3 class="font-semibold">快捷操作</h3>
        </template>
        <div class="space-y-2">
          <UButton to="/jobs" variant="outline" class="w-full justify-start" icon="i-lucide-list">
            浏览岗位列表
          </UButton>
          <UButton to="/analytics" variant="outline" class="w-full justify-start" icon="i-lucide-pie-chart">
            数据分析
          </UButton>
          <UButton to="/spider" variant="outline" class="w-full justify-start" icon="i-lucide-spider">
            爬虫管理
          </UButton>
        </div>
      </UCard>
    </div>
  </div>
</template>
