import config from '@/config'
import { SubFilterPair } from '@/types/filter'
import { beginFilterCheck, hideEle, showEle } from '@/utils/tool'
import { useThrottleFn } from '@vueuse/core'
import { limitAsync } from 'es-toolkit/promise'

// 限制并发
const limit = limitAsync((fn: () => Promise<void>) => fn(), 10)

// 同一节流窗口内不同列表不能互相覆盖。一起唤醒，按元素跳过已被替代的请求。
const pending: (() => void)[] = []
const startBatch = useThrottleFn(() => {
    for (const start of pending.splice(0)) start()
}, 100, true)

/**
 * 对元素并发检测。普通过滤可由白名单豁免，强制黑名单优先。
 * @param enableFilterVisitSign 是否标记已检测过
 * @param hideMode style 用 display 隐藏，sign 用属性隐藏
 * @param noThrottle 需要立即获取过滤结果时跳过节流
 */
export const coreCheck = async (
    elements: HTMLElement[],
    enableFilterVisitSign = true,
    hideMode: 'style' | 'sign',
    blackPairs: SubFilterPair[],
    whitePairs?: SubFilterPair[],
    forceBlackPairs?: SubFilterPair[],
    noThrottle?: boolean,
): Promise<Set<number>> => {
    const current = beginFilterCheck(elements)
    if (!noThrottle) {
        await new Promise<void>((resolve) => {
            pending.push(resolve)
            void startBatch()
        })
    }
    const toHideIdx = new Set<number>()
    if (!elements.some(current)) return toHideIdx

    const tasks = elements.map((el, idx) =>
        limit(async () => {
            if (!current(el)) return
            const blackTasks: Promise<void>[] = []
            blackPairs.forEach((pair) => {
                blackTasks.push(pair[0].check(el, pair[1]))
            })
            const forceBlackTasks: Promise<void>[] = []
            forceBlackPairs?.forEach((pair) => {
                forceBlackTasks.push(pair[0].check(el, pair[1]))
            })
            await Promise.all(blackTasks).catch(async () => {
                // 命中黑名单，构建白名单任务
                const whiteTasks: Promise<void>[] = []
                whitePairs?.forEach((pair) => {
                    whiteTasks.push(pair[0].check(el, pair[1]))
                })
                await Promise.all(whiteTasks)
                    .then(() => {
                        // 命中黑名单，未命中白名单
                        toHideIdx.add(idx)
                    })
                    .catch(() => {})
            })
            await Promise.all(forceBlackTasks).catch(() => {
                // 命中高权限黑名单
                toHideIdx.add(idx)
            })
        }),
    )

    await Promise.all(tasks)
        .catch(() => {})
        .finally(() => {
            for (const idx of toHideIdx) {
                if (!current(elements[idx])) toHideIdx.delete(idx)
            }
            // 隐藏元素、标记已访问
            requestAnimationFrame(() => {
                for (let i = 0; i < elements.length; i++) {
                    if (!current(elements[i])) continue
                    toHideIdx.has(i) ? hideEle(elements[i], hideMode) : showEle(elements[i], hideMode)
                    enableFilterVisitSign && elements[i].setAttribute(config.filterVisitSign, '')
                }
            })
        })
    return toHideIdx
}
