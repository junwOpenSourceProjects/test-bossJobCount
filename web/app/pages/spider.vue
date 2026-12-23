<script setup lang="ts">
definePageMeta({
  layout: 'default',
})

const keyword = ref('java')
const city = ref('101210100')
const maxPages = ref(3)
const headless = ref(true)
const running = ref(false)
const result = ref<{ keyword: string; city: string; pages: number; found: number; inserted: number; skipped: number } | null>(null)
const error = ref('')

async function startSpider() {
  running.value = true
  error.value = ''
  result.value = null
  try {
    result.value = await $fetch('/api/spider/start', {
      method: 'POST',
      body: {
        keyword: keyword.value,
        city: city.value,
        maxPages: Number(maxPages.value),
        headless: headless.value,
      },
    })
  } catch (e: unknown) {
    const err = e as { data?: { message?: string }; message?: string }
    error.value = err?.data?.message || err?.message || '启动失败'
  } finally {
    running.value = false
  }
}
</script>

<template>
  <div class="p-6 space-y-6">
    <div>
      <h1 class="text-2xl font-bold">爬虫任务</h1>
      <p class="text-muted mt-1">抓取 Boss 直聘岗位数据（按链接去重，重复抓取不会重复入库）</p>
    </div>

    <UCard class="max-w-2xl">
      <div class="space-y-4">
        <UFormField label="关键词">
          <UInput v-model="keyword" placeholder="java" class="w-full" />
        </UFormField>
        <UFormField label="城市代码" hint="杭州 101210100，北京 101010100，上海 101020100，深圳 101280600">
          <UInput v-model="city" placeholder="101210100" class="w-full" />
        </UFormField>
        <UFormField label="最多抓取页数" hint="0 表示抓取全部分页">
          <UInput v-model="maxPages" type="number" min="0" max="50" class="w-full" />
        </UFormField>
        <UFormField label="无头模式">
          <USwitch v-model="headless" />
          <span class="text-sm text-muted ml-2">开启后不弹出浏览器窗口</span>
        </UFormField>
        <UButton icon="i-lucide-play" :loading="running" @click="startSpider">
          {{ running ? '爬取中…' : '启动爬虫' }}
        </UButton>
      </div>
    </UCard>

    <UAlert v-if="error" color="error" title="启动失败" :description="error" icon="i-lucide-alert-circle" />

    <UCard v-if="result" class="max-w-2xl">
      <template #header>
        <h3 class="font-semibold">抓取结果</h3>
      </template>
      <dl class="grid grid-cols-2 gap-4 text-sm">
        <div><dt class="text-muted">关键词</dt><dd class="font-medium">{{ result.keyword }}</dd></div>
        <div><dt class="text-muted">城市代码</dt><dd class="font-medium">{{ result.city }}</dd></div>
        <div><dt class="text-muted">抓取页数</dt><dd class="font-medium">{{ result.pages }}</dd></div>
        <div><dt class="text-muted">列表发现</dt><dd class="font-medium">{{ result.found }}</dd></div>
        <div><dt class="text-muted">新增入库</dt><dd class="font-medium text-primary">{{ result.inserted }}</dd></div>
        <div><dt class="text-muted">跳过（重复/失败）</dt><dd class="font-medium">{{ result.skipped }}</dd></div>
      </dl>
    </UCard>
  </div>
</template>
