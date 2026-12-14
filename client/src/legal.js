import { loadAppearance } from './appearance'

document.documentElement.dataset.theme = loadAppearance().theme
