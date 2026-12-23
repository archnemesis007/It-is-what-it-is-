import { coveredAreas } from '@/core/safeZones'
import { useDoc } from '@/state/editor'
import { useView } from '@/state/view'
import { Switch } from '@/ui/Switch'

export function ViewPanel() {
  const doc = useDoc()
  const { cutLines, snapping, safeZones, setView } = useView()
  const fits = coveredAreas(doc).length === 0
  const hint = fits
    ? 'This shape is shown in full, so there is nothing to mark'
    : doc.ratio === '9:16'
      ? 'Shades what Instagram covers at the top and bottom'
      : 'Shades what your profile trims from slide 1'
  return (
    <div className="grid gap-1">
      <Switch
        label="Cut lines"
        checked={cutLines}
        onChange={(checked) => setView({ cutLines: checked })}
      />
      <Switch
        label="Snapping"
        checked={snapping}
        onChange={(checked) => setView({ snapping: checked })}
      />
      <Switch
        label="Safe zones"
        hint={hint}
        checked={safeZones && !fits}
        disabled={fits}
        onChange={(checked) => setView({ safeZones: checked })}
      />
      <p className="pt-1 text-xs text-muted">Guides are never part of what you export.</p>
    </div>
  )
}
