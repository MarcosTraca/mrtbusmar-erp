import React, { useState } from 'react'
import { Smile } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

interface EmojiPickerPopoverProps {
  onSelectEmoji: (emoji: string) => void
  disabled?: boolean
}

const EMOJI_CATEGORIES = [
  {
    name: 'Frequentes',
    emojis: ['👍', '👋', '🙏', '😊', '✅', '❤️', '👏', '🤝', '🎯', '🔥', '🎉', '👀'],
  },
  {
    name: 'Rostos e Emoções',
    emojis: [
      '😀',
      '😃',
      '😄',
      '😁',
      '😅',
      '😂',
      '🤣',
      '🙂',
      '😉',
      '😊',
      '😇',
      '🥰',
      '😍',
      '🤩',
      '😘',
      '😋',
      '😎',
      '🥳',
      '🤔',
      '😐',
      '😑',
      '🙄',
      '😥',
      '😮',
      '🤐',
      '😯',
      '😪',
      '😫',
      '🥱',
      '😴',
      '😌',
      '😛',
      '😜',
    ],
  },
  {
    name: 'Mãos e Gestos',
    emojis: [
      '👍',
      '👎',
      '👌',
      '✌️',
      '🤞',
      '🤟',
      '🤘',
      '🤙',
      '👈',
      '👉',
      '👆',
      '👇',
      '✋',
      '🤚',
      '🖐️',
      '🖖',
      '👋',
      '🤝',
      '🙏',
      '✍️',
      '💪',
      '👏',
    ],
  },
  {
    name: 'Trabalho e Objetos',
    emojis: [
      '💼',
      '📁',
      '📄',
      '📝',
      '📊',
      '📈',
      '📌',
      '📎',
      '✂️',
      '🖊️',
      '📅',
      '💻',
      '📱',
      '📞',
      '☎️',
      '✉️',
      '📦',
      '🚚',
      '🚗',
      '🛠️',
      '⚙️',
      '🔒',
    ],
  },
  {
    name: 'Símbolos',
    emojis: [
      '✅',
      '❌',
      '⚠️',
      '⭐',
      '🌟',
      '💡',
      '🔔',
      '🔕',
      '❓',
      '❗',
      '💯',
      '🔴',
      '🟢',
      '🔵',
      '🟡',
      '🟣',
      '⚫',
      '⚪',
      '🟩',
      '🟦',
      '🟨',
      '🟧',
    ],
  },
]

export const EmojiPickerPopover: React.FC<EmojiPickerPopoverProps> = ({
  onSelectEmoji,
  disabled,
}) => {
  const [open, setOpen] = useState(false)

  const handlePick = (emoji: string) => {
    onSelectEmoji(emoji)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={disabled}
          className="text-[#2070A0] hover:bg-[#2070A0]/10 rounded-full h-9 w-9 shrink-0"
          title="Inserir emoji"
        >
          <Smile className="w-5 h-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        className="w-72 p-3 bg-white shadow-xl border rounded-xl"
      >
        <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
          {EMOJI_CATEGORIES.map((cat) => (
            <div key={cat.name} className="space-y-1">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                {cat.name}
              </span>
              <div className="grid grid-cols-6 gap-1">
                {cat.emojis.map((emoji, idx) => (
                  <button
                    key={`${cat.name}-${idx}`}
                    type="button"
                    onClick={() => handlePick(emoji)}
                    className="h-8 w-8 flex items-center justify-center text-lg hover:bg-slate-100 rounded-lg transition-transform hover:scale-110 active:scale-95"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
