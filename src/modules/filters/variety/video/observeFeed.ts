import config from '@/config'

// 首页和分区只增量检查新卡片。作者链接有时比卡片晚出现，换一批时也可能复用卡片。
export const observeFeed = (root: HTMLElement, card: string, owner: string, checkIncr: () => void) => {
    const invalidate = (node: Element) => {
        // 首页只检查容器的直接子卡。内层 .is-rcmd 也可能命中，不能只清最近一层。
        let current = node.closest(card)
        while (current && current !== root) {
            current.removeAttribute(config.filterVisitSign)
            current = current.parentElement?.closest(card) ?? null
        }
    }

    new MutationObserver((changes) => {
        let changed = false
        for (const { target, type, addedNodes, removedNodes } of changes) {
            if (!(target instanceof Element)) continue
            // 空间链接可能在作者节点自身、内部或包裹作者节点的 a 上。
            const wrapsOwner = type === 'attributes' && target.querySelector(owner)
            if (target.matches(owner) || target.closest(owner) || wrapsOwner) {
                invalidate(target)
                changed = true
            }
            if (type !== 'childList') continue
            for (const node of addedNodes) {
                if (!(node instanceof Element)) continue
                // 滚动列表可能重用已访问的节点，离开观察范围期间的修改无法被监听。
                if (node.matches(card)) {
                    node.removeAttribute(config.filterVisitSign)
                    changed = true
                }
                for (const nested of node.querySelectorAll(card)) {
                    nested.removeAttribute(config.filterVisitSign)
                    changed = true
                }
            }
            const ownerChanged = [...addedNodes, ...removedNodes].some(
                (node) => node instanceof Element && (node.matches(owner) || node.querySelector(owner)),
            )
            if (ownerChanged) {
                invalidate(target)
                changed = true
            }
        }
        if (changed) checkIncr()
    }).observe(root, { childList: true, subtree: true, attributeFilter: ['href'] })
}
