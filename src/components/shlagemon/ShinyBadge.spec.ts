import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ShinyBadge from './ShinyBadge.vue'

function mountBadge(shiny: boolean, ultra: boolean) {
  return mount(ShinyBadge, {
    props: { shiny, ultra },
    global: {
      directives: { tooltip: {} },
    },
  })
}

describe('shinyBadge', () => {
  it('reste invisible pour un Shlagémon normal', () => {
    expect(mountBadge(false, false).find('[role="img"]').exists()).toBe(false)
  })

  it('marque un shiny', () => {
    expect(mountBadge(true, false).find('[role="img"]').classes()).toContain('is-shiny')
  })

  it('marque un ultra même sans isShiny', () => {
    expect(mountBadge(false, true).find('[role="img"]').classes()).toContain('is-ultra')
  })
})
