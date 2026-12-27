import { GM_getValue } from '$'

// 不把字符串转为 Number，避免长 UID 被舍入。数字来源若已丢失精度则放弃。
export const normalizeUid = (value: unknown): string | undefined => {
    if (typeof value === 'number') {
        return Number.isSafeInteger(value) && value > 0 ? String(value) : undefined
    }
    if (typeof value === 'string') {
        const uid = value.trim().replace(/^0+/, '')
        return /^\d+$/.test(uid) ? uid : undefined
    }
}

export const uidFromSpaceUrl = (url: string | null | undefined): string | undefined => {
    if (typeof url !== 'string') return
    const path = url.trim().split(/[?#]/, 1)[0]
    // 拒绝会被浏览器折叠、改变首段 UID 的路径，包括编码的 ../ 和反斜杠。
    if (/[\\\p{Cc}]/u.test(path) || /\/(?:\.|%2e){1,2}(?:\/|$)/i.test(path)) return
    const match = path.match(/^(?:https?:)?\/\/space\.bilibili\.com\/(\d+)(?:\/|$)/i)
    return normalizeUid(match?.[1])
}

// 已损坏的记录不能经过 join() 变成“合法”的 UID。仍匹配可验证的条目，但禁止覆盖原值。
export const readUidList = (key: string): { values: string[]; valid: boolean; unavailable?: boolean } => {
    const values = new Set<string>()
    try {
        const data = GM_getValue<unknown>(key, [])
        if (Array.isArray(data)) {
            let valid = true
            for (const entry of data) {
                const uid = normalizeUid(entry)
                if (uid) values.add(uid)
                else valid = false
            }
            return { values: [...values], valid }
        }
    } catch {
        // 存储暂时不可用与确实读到空名单不同。保留上一次成功载入的过滤结果。
        return { values: [], valid: false, unavailable: true }
    }
    return { values: [], valid: false }
}
