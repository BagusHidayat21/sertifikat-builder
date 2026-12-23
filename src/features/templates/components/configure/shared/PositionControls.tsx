import { AlignCenterHorizontal, AlignCenterVertical } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface PositionControlsProps {
  x: number;
  y: number;
  maxX?: number;
  maxY?: number;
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
  maxX,
  maxY,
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
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label htmlFor={xId} className="text-xs">
            {xLabel}
          </Label>
          <Input
            id={xId}
            type="number"
            min="0"
            max={maxX}
            step="1"
            value={Math.round(x)}
            onChange={(e) => onChangeX(Number(e.target.value) || 0)}
            className="h-8 text-xs"
          />
        </div>
        <div>
          <Label htmlFor={yId} className="text-xs">
            {yLabel}
          </Label>
          <Input
            id={yId}
            type="number"
            min="0"
            max={maxY}
            step="1"
            value={Math.round(y)}
            onChange={(e) => onChangeY(Number(e.target.value) || 0)}
            className="h-8 text-xs"
          />
        </div>
      </div>
      {onCenter && (
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onCenter("x")}
            className="h-7 text-[11px] gap-1"
            title={centerXLabel}
          >
            <AlignCenterHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{centerXLabel}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onCenter("y")}
            className="h-7 text-[11px] gap-1"
            title={centerYLabel}
          >
            <AlignCenterVertical className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{centerYLabel}</span>
          </Button>
        </div>
      )}
    </div>
  );
}
