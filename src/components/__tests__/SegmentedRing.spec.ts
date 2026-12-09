import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SegmentedRing from '../SegmentedRing.vue'

const fillPairs = (wrapper: ReturnType<typeof mount>) => {
    const dash = wrapper.findAll('circle')[1]!.attributes('stroke-dasharray')!.split(' ')
    // One dash/gap pair per lit segment, then a single "0 <rest>" pair
    return (dash.length - 2) / 2
}

describe('SegmentedRing', () => {
    it('lights one segment per value, out of total', () => {
        const wrapper = mount(SegmentedRing, { props: { value: 10, total: 40 } })

        expect(fillPairs(wrapper)).toBe(10)
        expect(wrapper.attributes('data-lit')).toBe('10')
    })

    it('clamps the value to the ring', () => {
        expect(mount(SegmentedRing, { props: { value: 50, total: 40 } }).attributes('data-lit')).toBe('40')
        expect(mount(SegmentedRing, { props: { value: -2, total: 40 } }).attributes('data-lit')).toBe('0')
    })

    it('pulses only in the urgent tone, and is hidden from screen readers', () => {
        const urgent = mount(SegmentedRing, { props: { value: 2, total: 40, tone: 'urgent' } })
        expect(urgent.get('svg').classes()).toContain('animate-ring-pulse')
        expect(urgent.get('svg').attributes('aria-hidden')).toBe('true')

        expect(mount(SegmentedRing, { props: { value: 20, total: 40 } }).get('svg').classes()).not.toContain('animate-ring-pulse')
    })

    it('renders its slot in the middle', () => {
        const wrapper = mount(SegmentedRing, { props: { value: 1, total: 4 }, slots: { default: '<span>1</span>' } })
        expect(wrapper.text()).toBe('1')
    })
})
