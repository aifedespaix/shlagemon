import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import BallIcon from '~/components/ball/Icon.vue'
import { allItems } from '~/data/items'
import { balls } from '~/data/items/shlageball'
import { ballColors, isBallId } from '~/utils/ball'
import { itemVisualKey } from '~/utils/itemVisual'
import ItemVisual from './Visual.vue'

const HEX = /^#[0-9a-f]{6}$/i

describe('visuel des balls : une seule source de vérité', () => {
  it('chaque ball du jeu a une entrée de couleurs valide et unique', () => {
    const seen = new Set<string>()
    for (const ball of balls) {
      const colors = ballColors[ball.id]
      expect(colors, `ball sans couleurs : ${ball.id}`).toBeDefined()
      expect(colors.top).toMatch(HEX)
      expect(colors.bottom).toMatch(HEX)
      const key = `${colors.top}${colors.bottom}`
      expect(seen.has(key), `${ball.id} a les mêmes couleurs qu'une autre ball`).toBe(false)
      seen.add(key)
    }
  })

  it('aucune entrée de couleurs ne reste sans ball', () => {
    for (const id of Object.keys(ballColors))
      expect(balls.some(b => b.id === id), `couleurs orphelines : ${id}`).toBe(true)
  })

  it('tout objet qui utilise le sprite de ball est une ball déclarée', () => {
    for (const item of allItems) {
      if (item.image?.startsWith('/items/shlageball/'))
        expect(isBallId(item.id), `${item.id} utilise le sprite de ball sans être une ball`).toBe(true)
    }
  })

  it('itemVisual affiche chaque ball avec les couleurs de la table', () => {
    for (const ball of balls) {
      const wrapper = mount(ItemVisual, {
        props: { item: ball },
        global: {
          components: { BallIcon },
        },
      })
      const style = wrapper.get('svg').attributes('style') ?? ''
      expect(style, ball.id).toContain(ballColors[ball.id].top)
      expect(style, ball.id).toContain(ballColors[ball.id].bottom)
    }
  })

  it('les balls ont des clés de visuel distinctes, les autres objets gardent icône ou image', () => {
    const keys = balls.map(b => itemVisualKey(b))
    expect(new Set(keys).size).toBe(balls.length)
    expect(itemVisualKey({ id: 'x', icon: 'i-a', iconClass: 'c' })).toBe('icon:i-a|c')
  })
})
