"use client";
import { Button } from "./ui/button";
import { Printer } from "lucide-react";
export function Print() {
  return (
    <Button variant="outline" onClick={() => window.print()}>
      <Printer />
      Print / PDF
    </Button>
  );
}
