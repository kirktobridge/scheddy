/**
 * Metric icons (B-97): each metric rule carries the name of one line icon from
 * this small set instead of an emoji. Names are lucide's kebab-case names; the
 * component map lives in src/components/MetricIcon.tsx so this stays pure.
 */

export const METRIC_ICONS = [
  'plane',
  'utensils',
  'wine',
  'heart',
  'dumbbell',
  'coffee',
  'star',
  'music',
  'book-open',
  'house',
  'heart-pulse',
  'paw-print',
  'gamepad-2',
  'bike',
  'users',
  'briefcase',
  'graduation-cap',
  'palette',
  'film',
  'trees',
  'baby',
  'shopping-cart',
  'party-popper',
  'tag',
] as const

export type MetricIconName = (typeof METRIC_ICONS)[number]

/** The plain fallback for an emoji, or text, that matches nothing in the set. */
export const FALLBACK_METRIC_ICON: MetricIconName = 'tag'

/** Words shown to screen readers and in the picker's tooltips. */
export const METRIC_ICON_LABELS: Record<MetricIconName, string> = {
  plane: 'Travel',
  utensils: 'Food',
  wine: 'Drinks',
  heart: 'Heart',
  dumbbell: 'Fitness',
  coffee: 'Coffee',
  star: 'Star',
  music: 'Music',
  'book-open': 'Reading',
  house: 'Home',
  'heart-pulse': 'Health',
  'paw-print': 'Pets',
  'gamepad-2': 'Games',
  bike: 'Outdoors and sport',
  users: 'Friends and family',
  briefcase: 'Work',
  'graduation-cap': 'Learning',
  palette: 'Art',
  film: 'Movies',
  trees: 'Nature',
  baby: 'Kids',
  'shopping-cart': 'Shopping',
  'party-popper': 'Parties',
  tag: 'Tag',
}

/**
 * The emoji match table: each saved emoji → its closest icon. Keys are stored
 * bare (no variation selector, skin tone or ZWJ tail; see `bareEmoji`).
 */
const EMOJI_TO_ICON: Record<string, MetricIconName> = {}
const TABLE: [MetricIconName, string][] = [
  ['plane', '✈ 🛫 🛬 🛩 🧳 🌍 🌎 🌏 🗺 🏖 🏝 🚗 🚙 🚆 🚄 🚢 ⛵ 🏕 🗽 🧭 🛳 🚌'],
  ['utensils', '🍽 🍴 🍕 🍔 🍜 🍣 🍝 🥗 🌮 🍱 🥘 🍲 🍳 🥐 🍰 🧁 🍩 🍪 🥪 🌯 🍛'],
  ['wine', '🍷 🍸 🍹 🍺 🍻 🥂 🥃 🍾 🍶 🧉'],
  ['heart', '❤ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💕 💖 💗 💘 💝 💞 💓 💑 💏 😍 🥰 💋 🌹 💐 ♥'],
  ['dumbbell', '🏋 💪 🏃 🤸 🥊 🧘 🏊 🤾 🏅 🥇 🏆 🧗 🚣 🏄'],
  ['coffee', '☕ 🍵 🧋 🫖'],
  ['star', '⭐ 🌟 ✨ 💫 ★ ☆ 🌠'],
  ['music', '🎵 🎶 🎸 🎹 🎤 🎧 🥁 🎷 🎺 🎻 🪕 🎼'],
  ['book-open', '📚 📖 📕 📗 📘 📙 📓 📔 📒 📝 ✍'],
  ['house', '🏠 🏡 🛋 🛏 🧹 🧺 🏘'],
  ['heart-pulse', '🏥 💊 🩺 🦷 💉 🩹 🧠 🤒 😷 🩻'],
  ['paw-print', '🐶 🐕 🐱 🐈 🐾 🐩 🐇 🐹 🐴 🐎 🦮'],
  ['gamepad-2', '🎮 🕹 🎲 ♟ 🃏 🧩 🎯 🎳'],
  ['bike', '🚴 🚲 ⚽ 🏀 🏈 ⚾ 🎾 🏐 🏓 🏸 ⛳ 🎿 🏂 ⛷ 🛹 🚵'],
  ['users', '👥 👫 👬 👭 👪 👨 👩 🧑 🤝 🫂 👋'],
  ['briefcase', '💼 🏢 💻 🖥 📊 📈 🗂'],
  ['graduation-cap', '🎓 🏫 🧪 🔬 ✏'],
  ['palette', '🎨 🖌 🖍 🧶 🧵 📷 📸 🪡'],
  ['film', '🎬 🎥 🍿 📺 🎞 🎭 🎟 🎫'],
  ['trees', '🌲 🌳 🌴 🌿 🌱 🍃 🌻 🌸 🌼 🏔 ⛰ 🌄 🌅 🥾 🏞 ⛺'],
  ['baby', '👶 🍼 🧸 🧒 👧 👦 🚼'],
  ['shopping-cart', '🛒 🛍 🏪 💳 💰 🧾'],
  ['party-popper', '🎉 🎊 🎂 🎈 🎁 🥳 🪩 🎆 🎇'],
]
for (const [icon, list] of TABLE) for (const e of list.split(' ')) EMOJI_TO_ICON[e] = icon

/** Drop variation selectors and skin tones, and keep only the first part of a ZWJ sequence. */
function bareEmoji(s: string): string {
  return s.split('‍')[0].replace(/[︎️]/g, '').replace(/[\u{1f3fb}-\u{1f3ff}]/gu, '').trim()
}

export function isMetricIcon(v: unknown): v is MetricIconName {
  return typeof v === 'string' && (METRIC_ICONS as readonly string[]).includes(v)
}

/**
 * A saved `icon` value → an icon from the set. Icon names pass through; a
 * saved emoji becomes its closest icon (✈️ → plane, 🏋️ → dumbbell); anything
 * else (🦑, typed "GYM", empty) becomes the plain tag.
 */
export function toMetricIcon(saved: unknown): MetricIconName {
  if (isMetricIcon(saved)) return saved
  if (typeof saved !== 'string') return FALLBACK_METRIC_ICON
  return EMOJI_TO_ICON[bareEmoji(saved)] ?? FALLBACK_METRIC_ICON
}

/**
 * Split a label saved before B-97 ("❤️ Date nights") into its icon and plain
 * text. A label with no leading emoji comes back unchanged, with no icon.
 */
export function splitLegacyLabel(label: string): { icon?: MetricIconName; text: string } {
  const m = /^(\p{Extended_Pictographic}[\p{Extended_Pictographic}\p{Emoji_Modifier}️‍]*)\s*(.*)$/u.exec(label)
  if (!m) return { text: label }
  return { icon: toMetricIcon(m[1]), text: m[2] }
}
