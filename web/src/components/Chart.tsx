"use client";
import { BarChart } from "echarts/charts";
import { GridComponent, LegendComponent, TooltipComponent } from "echarts/components";
import { init, use as register } from "echarts/core";
import { SVGRenderer } from "echarts/renderers";
import { useEffect, useRef } from "react";

register([BarChart, GridComponent, LegendComponent, TooltipComponent, SVGRenderer]);
interface Row { name: string; caught: number; couldnt: number; silent: number }

/** The same numbers are in the table below, so screen readers skip this. */
export function Chart({ rows }: { rows: Row[] }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!el.current) return;
    const c = init(el.current, null, { renderer: "svg" }), css = getComputedStyle(document.documentElement), v = (n: string) => css.getPropertyValue(`--color-${n}`).trim(), list = [...rows].reverse();
    const text = { color: v("fg"), fontFamily: getComputedStyle(document.body).fontFamily, fontSize: 14 };
    const series = (name: string, key: "caught" | "couldnt" | "silent", color: string, fg: string) => ({ name, type: "bar" as const, stack: "a", barWidth: 22, itemStyle: { color, borderColor: v("bg"), borderWidth: 1 }, label: { show: true, color: fg, fontWeight: 700, formatter: (p: { value?: unknown }) => (p.value ? String(p.value) : "") }, data: list.map((r) => r[key]) });
    c.setOption({
      animation: !matchMedia("(prefers-reduced-motion: reduce)").matches, textStyle: text,
      legend: { top: 0, left: 0, itemGap: 18, textStyle: text }, tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, backgroundColor: v("raised"), borderColor: v("edge"), textStyle: text },
      grid: { left: 0, right: 12, top: 60, bottom: 0, outerBoundsMode: "same", outerBoundsContain: "axisLabel" },
      xAxis: { type: "value", minInterval: 1, splitLine: { lineStyle: { color: v("line") } }, axisLabel: { color: v("muted") } },
      yAxis: { type: "category", data: list.map((r) => r.name), axisTick: { show: false }, axisLine: { lineStyle: { color: v("edge") } }, axisLabel: { color: v("fg"), width: 130, overflow: "break" } },
      series: [series("Missed silently", "silent", v("mark"), v("mark-fg")), series("Couldn’t check", "couldnt", v("query"), v("query-fg")), series("Caught", "caught", v("edge"), v("bg"))],
    });
    const ro = new ResizeObserver(() => c.resize());
    ro.observe(el.current);
    return () => { ro.disconnect(); c.dispose(); };
  }, [rows]);
  return <div ref={el} aria-hidden="true" className="w-full" style={{ height: rows.length * 40 + 90 }} />;
}
