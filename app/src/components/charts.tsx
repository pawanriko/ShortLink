/**
 * Charts built from plain Views + react-native-svg only — no chart library.
 * Donut: real SVG pie slices (react-native-svg exports cleanly to web).
 * Bars/lines: flex heights + SVG polyline, animated in with Animated.
 */
import React, { useEffect, useState } from 'react';
import { Animated, Platform, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path, Polyline, Polygon } from 'react-native-svg';
import { useReducedMotion, useTheme } from '../store';
import { FONT } from '../theme';
import { formatNumber } from '../lib/format';
import { T } from './ui';

// -------------------------------------------------------------- bar chart ---
export function BarChart({
  data,
  height = 180,
  highlightIndex,
}: {
  data: { label: string; value: number }[];
  height?: number;
  highlightIndex?: number;
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [anim] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: 600, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [anim]);
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <View>
      <Animated.View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 8, opacity: anim }}>
        {data.map((d, i) => (
          <View key={d.label} style={{ flex: 1, alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
            <T size={11} mono color={colors.secondary} style={{ marginBottom: 2 }}>
              {formatNumber(d.value)}
            </T>
            <View
              style={{
                width: '70%',
                maxWidth: 44,
                height: Math.max(4, (d.value / max) * (height - 36)),
                backgroundColor: i === highlightIndex ? colors.primary : colors.teal,
                borderTopLeftRadius: 6,
                borderTopRightRadius: 6,
              }}
            />
            <T size={12} color={colors.secondary} style={{ marginTop: 6 }}>
              {d.label}
            </T>
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

// ------------------------------------------------------------- line chart ---
export function LineChart({ data, height = 180 }: { data: number[]; height?: number }) {
  const { colors } = useTheme();
  const { width: winWidth } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [anim] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: 600, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [anim]);
  const chartWidth = Math.max(240, Math.min(winWidth - 64, 760));
  if (data.length === 0) {
    return (
      <View style={{ height, alignItems: 'center', justifyContent: 'center' }}>
        <T size={14} color={colors.secondary}>
          No click data for this period.
        </T>
      </View>
    );
  }
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const span = max - min || 1;
  const padX = 8;
  const padTop = 12;
  const padBottom = 24;
  const innerH = height - padTop - padBottom;
  const points = data.map((v, i) => {
    const x = padX + (i / Math.max(data.length - 1, 1)) * (chartWidth - padX * 2);
    const y = padTop + innerH - ((v - min) / span) * innerH;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const area = `${padX},${padTop + innerH} ${points.join(' ')} ${chartWidth - padX},${padTop + innerH}`;
  return (
    <Animated.View style={{ opacity: anim }}>
      <Svg width={chartWidth} height={height}>
        <Polygon points={area} fill={colors.teal} opacity={0.12} />
        <Polyline points={points.join(' ')} fill="none" stroke={colors.primary} strokeWidth={2.5} strokeLinejoin="round" />
        {data.map((v, i) => {
          if (data.length > 40 && i % 7 !== 0 && i !== data.length - 1) return null;
          const x = padX + (i / Math.max(data.length - 1, 1)) * (chartWidth - padX * 2);
          const y = padTop + innerH - ((v - min) / span) * innerH;
          return <Circle key={i} cx={x} cy={y} r={3} fill={colors.primary} />;
        })}
      </Svg>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: padX }}>
        <T size={12} color={colors.secondary}>
          {`Day 1 · ${formatNumber(data[0])}`}
        </T>
        <T size={12} color={colors.secondary}>
          {`Day ${data.length} · ${formatNumber(data[data.length - 1])}`}
        </T>
      </View>
    </Animated.View>
  );
}

// ------------------------------------------------------------------ donut ---
function polar(cx: number, cy: number, r: number, angleDeg: number): [number, number] {
  const a = ((angleDeg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

function slicePath(cx: number, cy: number, rOuter: number, rInner: number, start: number, end: number): string {
  const [x0, y0] = polar(cx, cy, rOuter, end);
  const [x1, y1] = polar(cx, cy, rOuter, start);
  const [x2, y2] = polar(cx, cy, rInner, start);
  const [x3, y3] = polar(cx, cy, rInner, end);
  const large = end - start > 180 ? 1 : 0;
  return `M ${x0} ${y0} A ${rOuter} ${rOuter} 0 ${large} 0 ${x1} ${y1} L ${x2} ${y2} A ${rInner} ${rInner} 0 ${large} 1 ${x3} ${y3} Z`;
}

const DONUT_COLORS = ['#2563EB', '#0D9488', '#D97706', '#64748B', '#16A34A'];

export function Donut({
  data,
  size = 180,
  centerLabel,
}: {
  data: { name: string; value: number }[];
  size?: number;
  centerLabel?: string;
}) {
  const { colors } = useTheme();
  const total = data.reduce((a, d) => a + d.value, 0);
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = size / 2 - 4;
  const rInner = rOuter * 0.62;
  let angle = 0;
  const slices = data.map((d, i) => {
    const sweep = total > 0 ? (d.value / total) * 360 : 0;
    const start = angle;
    angle += sweep;
    return { ...d, path: sweep > 0 ? slicePath(cx, cy, rOuter, rInner, start, angle) : '', color: DONUT_COLORS[i % DONUT_COLORS.length] };
  });
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          {total === 0 ? (
            <Circle cx={cx} cy={cy} r={rOuter} fill="none" stroke={colors.cardBorder} strokeWidth={rOuter - rInner} />
          ) : (
            slices.map((s) => (s.path ? <Path key={s.name} d={s.path} fill={s.color} /> : null))
          )}
        </Svg>
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: FONT.monoBold, fontSize: 20, color: colors.text }}>{formatNumber(total)}</Text>
          {centerLabel ? (
            <Text style={{ fontFamily: FONT.regular, fontSize: 12, color: colors.secondary }}>{centerLabel}</Text>
          ) : null}
        </View>
      </View>
      <View style={{ gap: 6, flex: 1, minWidth: 140 }}>
        {data.map((d, i) => (
          <View key={d.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: DONUT_COLORS[i % DONUT_COLORS.length] }} />
            <T size={14} style={{ flex: 1 }}>
              {d.name}
            </T>
            <T size={14} mono color={colors.secondary}>
              {formatNumber(d.value)}
            </T>
            <T size={12} mono color={colors.secondary}>
              {total > 0 ? `${((d.value / total) * 100).toFixed(1)}%` : '0.0%'}
            </T>
          </View>
        ))}
      </View>
    </View>
  );
}
// ------------------------------------------------------------ browser bars ---
export function BarsList({ data }: { data: { name: string; value: number }[] }) {
  const { colors } = useTheme();
  const total = data.reduce((a, d) => a + d.value, 0);
  return (
    <View style={{ gap: 10 }}>
      {data.map((d, i) => (
        <View key={d.name}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
            <T size={14}>{d.name}</T>
            <T size={14} mono color={colors.secondary}>
              {formatNumber(d.value)} · {total > 0 ? `${((d.value / total) * 100).toFixed(1)}%` : '0.0%'}
            </T>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.cardBorder, overflow: 'hidden' }}>
            <View
              style={{
                width: `${total > 0 ? (d.value / total) * 100 : 0}%`,
                height: 8,
                backgroundColor: i === 0 ? colors.primary : colors.teal,
                borderRadius: 4,
              }}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

// ------------------------------------------------------------- top lists ---
export function TopList({ title, data }: { title: string; data: { name: string; value: number }[] }) {
  const { colors } = useTheme();
  return (
    <View>
      <T size={16} weight="semibold" style={{ marginBottom: 8 }}>
        {title}
      </T>
      {data.map((d, i) => (
        <View
          key={d.name}
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            paddingVertical: 6,
            borderBottomWidth: i === data.length - 1 ? 0 : 1,
            borderBottomColor: colors.cardBorder,
          }}
        >
          <T size={14}>{d.name}</T>
          <T size={14} mono>
            {formatNumber(d.value)}
          </T>
        </View>
      ))}
    </View>
  );
}

export const _platformNote = Platform.OS;
