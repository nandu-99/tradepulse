"use client";
import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";

export function FormSelect({
  id,
  name,
  label,
  options,
  defaultValue,
  className,
}: {
  id?: string;
  name: string;
  label: string;
  options: [string, string][];
  defaultValue: string;
  className?: string;
}) {
  // Radix reserves the empty value. Keep the original empty filter in GET forms.
  const [value, setValue] = useState(
    options.some(([key]) => key === defaultValue)
      ? defaultValue
      : options[0][0],
  );
  const selected = options.find(([key]) => key === value);
  return (
    <>
      <input type="hidden" name={name} value={value} />
      <Select
        value={value || "__all__"}
        onValueChange={(key) => setValue(key === "__all__" ? "" : key)}
      >
        <SelectTrigger id={id} aria-label={label} className={className}>
          <SelectValue>{selected?.[1]}</SelectValue>
        </SelectTrigger>
        <SelectContent position="popper" align="start" sideOffset={4}>
          {options.map(([key, text]) => (
            <SelectItem key={key} value={key || "__all__"}>
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );
}
