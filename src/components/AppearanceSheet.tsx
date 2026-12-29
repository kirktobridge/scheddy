import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useSettings } from '../store/settings'
import FreeTimeStyle from './FreeTimeStyle'

/**
 * The quick Appearance panel (B-99): a right-side Sheet with no dimming and no
 * focus trap, so the calendar behind it previews every change at once. Clicks
 * on the page don't close it; the × or Escape does.
 */
export default function AppearanceSheet({
  open,
  onOpenChange,
  onAllSettings,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAllSettings: () => void
}) {
  const [settings, update] = useSettings()
  return (
    <Sheet open={open} onOpenChange={onOpenChange} modal={false}>
      <SheetContent
        side="right"
        overlay={false}
        data-appearance-sheet=""
        className="w-[340px] gap-0 sm:max-w-[340px]"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <SheetHeader className="px-5 pt-6 pb-4">
          <SheetTitle>Appearance</SheetTitle>
          <SheetDescription>How free time looks on the calendar</SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-5">
          <FreeTimeStyle settings={settings} update={update} />
        </div>
        <SheetFooter className="px-5 pb-5">
          <Button type="button" variant="outline" onClick={onAllSettings}>
            All settings
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
