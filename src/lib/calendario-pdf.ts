import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import { brl } from "./format";

export type VisaoCalendario = "pagar" | "geral";

export type DiaCalendarioPdf = {
  dia: number;
  data: string;
  lancado: number;
  pago: number;
  pendente: number;
  quitado: boolean;
  aPagar: number;
  aReceber: number;
};

export type DadosCalendarioPdf = {
  ano: number;
  mes: number;
  mesNome: string;
  visao: VisaoCalendario;
  empresaLabel: string;
  hojeISO: string;
  emitidoEm: Date;
  lancadoMes: number;
  pagoMes: number;
  pendenteMes: number;
  aPagarMes: number;
  aReceberMes: number;
  celulas: (DiaCalendarioPdf | null)[];
};

const SEMANA = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];

const COR = {
  navy: rgb(0.08, 0.16, 0.29),
  ocean: rgb(0.12, 0.35, 0.54),
  texto: rgb(0.12, 0.16, 0.23),
  suave: rgb(0.39, 0.45, 0.55),
  claro: rgb(0.58, 0.64, 0.72),
  borda: rgb(0.8, 0.84, 0.88),
  bordaSuave: rgb(0.89, 0.91, 0.94),
  fundoSuave: rgb(0.97, 0.98, 0.99),
  branco: rgb(1, 1, 1),
  verde: rgb(0.08, 0.5, 0.24),
  verdeFundo: rgb(0.86, 0.99, 0.91),
  vermelho: rgb(0.73, 0.11, 0.11),
  vermelhoFundo: rgb(0.99, 0.89, 0.89),
};

function limparWinAnsi(texto: string): string {
  return texto
    .replace(/[\u00A0\u202F]/g, " ")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
}

function capitalizar(texto: string): string {
  return texto ? texto[0]!.toUpperCase() + texto.slice(1) : texto;
}

function formatarEmissao(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} às ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function desenharAjustado(
  page: PDFPage,
  textoBruto: string,
  opts: { x: number; y: number; maxW: number; font: PDFFont; size: number; color: RGB; minSize?: number },
) {
  const texto = limparWinAnsi(textoBruto);
  let size = opts.size;
  const minSize = opts.minSize ?? 6;
  while (size > minSize && opts.font.widthOfTextAtSize(texto, size) > opts.maxW) {
    size -= 0.5;
  }
  page.drawText(texto, { x: opts.x, y: opts.y, size, font: opts.font, color: opts.color });
}

export function nomeArquivoCalendarioPdf(ano: number, mes: number, empresaLabel: string): string {
  const mm = String(mes + 1).padStart(2, "0");
  const slug = empresaLabel
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `calendario-${ano}-${mm}${slug ? `-${slug}` : ""}.pdf`;
}

export async function gerarPdfCalendario(dados: DadosCalendarioPdf): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const W = 841.89;
  const H = 595.28;
  const page = doc.addPage([W, H]);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const M = 28;
  const innerW = W - M * 2;

  // Linha 1: Título + Mês/Ano + Emissão
  const titulo = `Calendário Financeiro - ${capitalizar(dados.mesNome)} de ${dados.ano}`;
  desenharAjustado(page, titulo, {
    x: M,
    y: H - 34,
    maxW: innerW - 180,
    font: bold,
    size: 15,
    color: COR.navy,
  });
  const emitido = limparWinAnsi(`Emitido em ${formatarEmissao(dados.emitidoEm)}`);
  const emitidoW = regular.widthOfTextAtSize(emitido, 8.5);
  page.drawText(emitido, {
    x: W - M - emitidoW,
    y: H - 31,
    size: 8.5,
    font: regular,
    color: COR.suave,
  });

  // Linha 2: Empresa + Visão ativa
  const visaoTexto =
    dados.visao === "pagar"
      ? "Visão: Contas a pagar (lançado x pago)"
      : "Visão: Geral (a pagar e a receber)";
  const visaoLimpo = limparWinAnsi(visaoTexto);
  const visaoW = regular.widthOfTextAtSize(visaoLimpo, 9);
  desenharAjustado(page, dados.empresaLabel, {
    x: M,
    y: H - 51,
    maxW: innerW - visaoW - 16,
    font: bold,
    size: 10,
    color: COR.ocean,
  });
  page.drawText(visaoLimpo, {
    x: W - M - visaoW,
    y: H - 51,
    size: 9,
    font: regular,
    color: COR.suave,
  });

  // Barra de resumo do mês
  const barraY = H - 88;
  const barraH = 26;
  page.drawRectangle({
    x: M,
    y: barraY,
    width: innerW,
    height: barraH,
    color: COR.fundoSuave,
    borderColor: COR.borda,
    borderWidth: 0.75,
  });

  const itensResumo: { rotulo: string; valor: string; cor: RGB }[] =
    dados.visao === "pagar"
      ? [
          { rotulo: "Lançado no mês: ", valor: brl(dados.lancadoMes), cor: COR.texto },
          {
            rotulo: "Pago: ",
            valor: `${brl(dados.pagoMes)}${dados.lancadoMes > 0 ? ` (${Math.round((dados.pagoMes / dados.lancadoMes) * 100)}%)` : ""}`,
            cor: COR.verde,
          },
          { rotulo: "Saldo a pagar: ", valor: brl(dados.pendenteMes), cor: COR.vermelho },
        ]
      : [
          { rotulo: "A pagar no mês: ", valor: brl(dados.aPagarMes), cor: COR.vermelho },
          { rotulo: "A receber no mês: ", valor: brl(dados.aReceberMes), cor: COR.verde },
        ];

  const passo = innerW / itensResumo.length;
  itensResumo.forEach((item, idx) => {
    const x0 = M + idx * passo + 12;
    const rot = limparWinAnsi(item.rotulo);
    const val = limparWinAnsi(item.valor);
    page.drawText(rot, { x: x0, y: barraY + 9, size: 9, font: regular, color: COR.suave });
    const rotW = regular.widthOfTextAtSize(rot, 9);
    desenharAjustado(page, val, {
      x: x0 + rotW,
      y: barraY + 9,
      maxW: passo - rotW - 20,
      font: bold,
      size: 9.5,
      color: item.cor,
    });
  });

  // Cabeçalho dos dias da semana
  const gridTop = barraY - 10;
  const headerH = 20;
  const colW = innerW / 7;
  page.drawRectangle({
    x: M,
    y: gridTop - headerH,
    width: innerW,
    height: headerH,
    color: COR.navy,
  });
  SEMANA.forEach((dia, idx) => {
    const txt = limparWinAnsi(dia);
    const w = bold.widthOfTextAtSize(txt, 8.5);
    page.drawText(txt, {
      x: M + idx * colW + (colW - w) / 2,
      y: gridTop - 13.5,
      size: 8.5,
      font: bold,
      color: COR.branco,
    });
  });

  // Grade de dias
  const gridBottom = 30;
  const numSemanas = Math.max(1, Math.ceil(dados.celulas.length / 7));
  const rowsTop = gridTop - headerH;
  const rowH = (rowsTop - gridBottom) / numSemanas;

  let destaqueHoje: { x: number; y: number } | null = null;

  dados.celulas.forEach((celula, idx) => {
    const col = idx % 7;
    const row = Math.floor(idx / 7);
    const x = M + col * colW;
    const y = rowsTop - (row + 1) * rowH;

    if (!celula) {
      page.drawRectangle({
        x,
        y,
        width: colW,
        height: rowH,
        color: COR.fundoSuave,
        borderColor: COR.bordaSuave,
        borderWidth: 0.5,
      });
      return;
    }

    const ehHoje = celula.data === dados.hojeISO;
    if (ehHoje) destaqueHoje = { x, y };
    page.drawRectangle({
      x,
      y,
      width: colW,
      height: rowH,
      color: COR.branco,
      borderColor: COR.borda,
      borderWidth: 0.6,
    });

    const padX = 5;
    const maxW = colW - padX * 2;
    page.drawText(String(celula.dia), {
      x: x + padX,
      y: y + rowH - 13,
      size: 9.5,
      font: bold,
      color: ehHoje ? COR.ocean : COR.texto,
    });

    if (dados.visao === "pagar") {
      if (celula.lancado > 0) {
        const yBase = y + rowH - 27;
        const esp = Math.min(13, (rowH - 24) / 3);
        desenharAjustado(page, `L: ${brl(celula.lancado)}`, {
          x: x + padX,
          y: yBase,
          maxW,
          font: regular,
          size: 8,
          color: COR.suave,
        });
        desenharAjustado(page, `P: ${brl(celula.pago)}`, {
          x: x + padX,
          y: yBase - esp,
          maxW,
          font: bold,
          size: 8,
          color: celula.pago > 0 ? COR.verde : COR.suave,
        });
        const pillH = Math.min(14, esp + 1);
        const pillY = yBase - esp * 2 - 3;
        page.drawRectangle({
          x: x + padX,
          y: pillY,
          width: maxW,
          height: pillH,
          color: celula.quitado ? COR.verdeFundo : COR.vermelhoFundo,
        });
        desenharAjustado(
          page,
          celula.quitado ? "Quitado" : `Falta ${brl(celula.pendente)}`,
          {
            x: x + padX + 3,
            y: pillY + 3.5,
            maxW: maxW - 6,
            font: bold,
            size: 7.5,
            color: celula.quitado ? COR.verde : COR.vermelho,
          },
        );
      }
    } else {
      let cursorY = y + rowH - 30;
      const pillH = 15;
      if (celula.aPagar > 0) {
        page.drawRectangle({
          x: x + padX,
          y: cursorY,
          width: maxW,
          height: pillH,
          color: COR.vermelhoFundo,
        });
        desenharAjustado(page, `Pagar: ${brl(celula.aPagar)}`, {
          x: x + padX + 3,
          y: cursorY + 4,
          maxW: maxW - 6,
          font: bold,
          size: 7.8,
          color: COR.vermelho,
        });
        cursorY -= pillH + 4;
      }
      if (celula.aReceber > 0) {
        page.drawRectangle({
          x: x + padX,
          y: cursorY,
          width: maxW,
          height: pillH,
          color: COR.verdeFundo,
        });
        desenharAjustado(page, `Receber: ${brl(celula.aReceber)}`, {
          x: x + padX + 3,
          y: cursorY + 4,
          maxW: maxW - 6,
          font: bold,
          size: 7.8,
          color: COR.verde,
        });
      }
    }
  });

  if (destaqueHoje !== null) {
    const { x, y } = destaqueHoje as { x: number; y: number };
    page.drawRectangle({
      x,
      y,
      width: colW,
      height: rowH,
      borderColor: COR.ocean,
      borderWidth: 1.5,
    });
  }

  // Rodapé
  const rodapeEsq = limparWinAnsi("Bussola Blu - Gestão Financeira");
  const rodapeDir = "Página 1 de 1";
  page.drawText(rodapeEsq, { x: M, y: 14, size: 7.5, font: regular, color: COR.claro });
  const dirLimpo = limparWinAnsi(rodapeDir);
  page.drawText(dirLimpo, {
    x: W - M - regular.widthOfTextAtSize(dirLimpo, 7.5),
    y: 14,
    size: 7.5,
    font: regular,
    color: COR.claro,
  });

  return doc.save();
}

export async function baixarPdfCalendario(bytes: Uint8Array, nomeArquivo: string): Promise<void> {
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
  const file = new File([blob], nomeArquivo, { type: "application/pdf" });
  const touch = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: nomeArquivo });
      return;
    } catch (e) {
      if ((e as DOMException).name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}