import './compat'
import { mount } from 'svelte'
import './styles/tokens.css'
import './styles/base.css'
import './styles/online.css'
import Practice from './App.svelte'
import Online from './ui/online/Online.svelte'
const target = document.getElementById('app')!
const practice = () => {
  location.hash = 'practice'
  location.reload()
}
if (location.hash === '#practice' || document.body.dataset.practice) {
  document.title = 'DarePop! · Local practice'
  mount(Practice, { target })
  if (!document.body.dataset.practice) {
    const back = document.createElement('a')
    back.href = location.href.split('#')[0]
    back.textContent = 'Back to online play'
    back.className = 'back-online'
    back.onclick = (e) => {
      e.preventDefault()
      location.hash = ''
      location.reload()
    }
    target.append(back)
  }
} else mount(Online, { target, props: { practice } })
