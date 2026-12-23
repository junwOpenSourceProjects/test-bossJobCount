<script setup lang="ts">
definePageMeta({
  layout: 'default',
})

interface JobItem {
  id: number
  name: string
  area: string
  salary: string
  link: string
  company: string
  desc: string
}

interface JobsResponse {
  items: JobItem[]
  total: number
  page: number
  pageSize: number
}

const page = ref(1)
const pageSize = 20
const search = ref('')
const keyword = ref('')

const query = computed(() => ({ page: page.value, pageSize, keyword: keyword.value || undefined }))
const { data, pending, refresh } = await useFetch<JobsResponse>('/api/jobs', { query })

const jobs = computed(() => data.value?.items ?? [])
const total = computed(() => data.value?.total ?? 0)
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))

const columns = [
  { accessorKey: 'id', header: 'ID' },
  { accessorKey: 'name', header: '岗位' },
  { accessorKey: 'company', header: '公司' },
  { accessorKey: 'area', header: '区域' },
  { accessorKey: 'salary', header: '薪资' },
]

function doSearch() {
  keyword.value = search.value.trim()
  page.value = 1
  refresh()
}

function goPage(next: number) {
  page.value = Math.min(Math.max(1, next), totalPages.value)
  refresh()
}

function exportCsv() {
  const header = ['id', 'name', 'company', 'area', 'salary', 'link']
  const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const lines = [header.join(','), ...jobs.value.map((row) => header.map((k) => escape((row as unknown as Record<string, unknown>)[k])).join(','))]
  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `boss-jobs-page-${page.value}.csv`
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="p-6 space-y-4">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold">岗位列表</h1>
        <p class="text-muted mt-1">共 {{ total.toLocaleString() }} 个岗位（第 {{ page }} / {{ totalPages }} 页）</p>
      </div>
      <div class="flex gap-2">
        <UButton variant="outline" icon="i-lucide-download" :disabled="!jobs.length" @click="exportCsv">导出 CSV</UButton>
      </div>
    </div>

    <UCard>
      <template #header>
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-2">
            <UInput
              v-model="search"
              icon="i-lucide-search"
              placeholder="搜索岗位 / 公司 / 区域..."
              class="w-80"
              @keyup.enter="doSearch"
            />
            <UButton :loading="pending" @click="doSearch">搜索</UButton>
          </div>
          <div class="flex items-center gap-2">
            <UButton variant="outline" :disabled="page <= 1" @click="goPage(page - 1)">上一页</UButton>
            <UButton variant="outline" :disabled="page >= totalPages" @click="goPage(page + 1)">下一页</UButton>
          </div>
        </div>
      </template>

      <UTable :data="jobs" :columns="columns" :loading="pending" />
    </UCard>
  </div>
</template>
