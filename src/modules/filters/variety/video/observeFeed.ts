import config from '@/config'

// 首页和分区只增量检查新卡片。作者链接有时比卡片晚出现，换一批时也可能复用卡片。
export const observeFeed = (root: HTMLElement, card: string, owner: string, checkIncr: () => void) => {
    const contains = (node: Node, selector: string) =>
        node instanceof Element && (node.matches(selector) || !!node.querySelector(selector))

    new MutationObserver((changes) => {
        let changed = false
        for (const { target, type, addedNodes, removedNodes } of changes) {
            if (!(target instanceof Element)) continue
            if (type === 'childList' && Array.from(addedNodes).some((node) => contains(node, card))) {
                changed = true
            }
            const authorChanged =
                type === 'attributes'
                    ? target.matches(owner)
                    : [...addedNodes, ...removedNodes].some((node) => contains(node, owner))
            if (authorChanged) {
                target.closest(card)?.removeAttribute(config.filterVisitSign)
                changed = true
            }
        }
        if (changed) checkIncr()
    }).observe(root, { childList: true, subtree: true, attributeFilter: ['href'] })
}
