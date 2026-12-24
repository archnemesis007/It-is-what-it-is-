import { changeRatio } from '@/core/slides'
import { useDoc, useEditor } from '@/state/editor'
import { Choice } from '@/ui/Choice'
import { RATIO_OPTIONS } from '../../ratios'

export function RatioPanel() {
  const { ratio } = useDoc()
  const { apply } = useEditor.getState()
  return (
    <Choice
      label="Slide shape"
      value={ratio}
      onChange={(next) => apply((doc) => changeRatio(doc, next))}
      options={RATIO_OPTIONS}
    />
  )
}
