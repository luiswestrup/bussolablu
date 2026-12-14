import { useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { dataFiltroCompleta } from "@/lib/data-filtro";

/** Mantém a digitação local; somente a confirmação altera o período da consulta. */
export function CampoDataFiltro({ value, onChange, rotulo }: {
  value: string;
  onChange: (value: string) => void;
  rotulo: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const digitando = useRef(false);
  const confirmado = useRef(value);

  useEffect(() => {
    if (input.current) input.current.value = value;
    confirmado.current = value;
    digitando.current = false;
  }, [value]);

  const confirmar = (campo: HTMLInputElement) => {
    if (campo.validity.badInput || !dataFiltroCompleta(campo.value)) {
      campo.value = value;
      return;
    }
    if (campo.value !== confirmado.current) {
      confirmado.current = campo.value;
      onChange(campo.value);
    }
  };

  return (
    <Input
      type="date"
      aria-label={rotulo}
      ref={input}
      defaultValue={value}
      className="w-[150px]"
      onPointerDown={() => { digitando.current = false; }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.blur();
        } else if (e.key === "Tab") {
          confirmar(e.currentTarget);
        } else if (/^\d$/.test(e.key) || ["Backspace", "Delete", "ArrowUp", "ArrowDown"].includes(e.key)) {
          digitando.current = true;
        }
      }}
      onChange={(e) => {
        // O calendário entrega a seleção completa sem uma sequência de digitação.
        if (!digitando.current) confirmar(e.currentTarget);
      }}
      onBlur={(e) => {
        confirmar(e.currentTarget);
        digitando.current = false;
      }}
    />
  );
}