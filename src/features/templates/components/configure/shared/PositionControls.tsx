import { AlignCenterHorizontal, AlignCenterVertical } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface PositionControlsProps {
  x: number;
  y: number;
  onChangeX: (value: number) => void;
  onChangeY: (value: number) => void;
  onCenter?: (axis: "x" | "y") => void;
  xLabel: string;
  yLabel: string;
  centerXLabel: string;
  centerYLabel: string;
}

/** Shared X/Y coordinate inputs + center buttons for Text, Photo, and QR layer inspectors. */
export function PositionControls({
  x,
  y,
  onChangeX,
  onChangeY,
  onCenter,
  xLabel,
  yLabel,
  centerXLabel,
  centerYLabel,
}: PositionControlsProps) {
  const id = useId();
  const xId = `${id}-x`;
  const yId = `${id}-y`;

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
        <div>
          <Label htmlFor={xId} className="text-[10px] sm:text-xs text-ink-soft">
            {xLabel}
          </Label>
          <Input
            id={xId}
            type="number"
            value={Math.round(x)}
            onChange={(e) => onChangeX(Number(e.target.value) || 0)}
            className="mt-1 h-8 text-xs sm:h-9 sm:text-sm"
          />
        </div>
        <div>
          <Label htmlFor={yId} className="text-[10px] sm:text-xs text-ink-soft">
            {yLabel}
          </Label>
          <Input
            id={yId}
            type="number"
            value={Math.round(y)}
            onChange={(e) => onChangeY(Number(e.target.value) || 0)}
            className="mt-1 h-8 text-xs sm:h-9 sm:text-sm"
          />
        </div>
      </div>
      {onCenter && (
        <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onCenter("x")}
            className="h-7 gap-1 text-[10px] sm:h-8 sm:text-xs"
          >
            <AlignCenterHorizontal className="size-3.5" aria-hidden="true" />
            {centerXLabel}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onCenter("y")}
            className="h-7 gap-1 text-[10px] sm:h-8 sm:text-xs"
          >
            <AlignCenterVertical className="size-3.5" aria-hidden="true" />
            {centerYLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
