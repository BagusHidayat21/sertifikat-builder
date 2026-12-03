/**
 * Lets a long certificate number like SERKOM/UBIG/JWP/024/2026 wrap after a slash, never inside a
 * part. <wbr> adds a break chance without adding characters, so copying the number stays exact.
 */
export function NumberWithBreaks({ value }: { value: string }) {
  return (
    <span className="tabular-nums">
      {value.split("/").map((part, index) => (
        <span key={index}>
          {index > 0 && (
            <>
              /<wbr />
            </>
          )}
          {part}
        </span>
      ))}
    </span>
  );
}
