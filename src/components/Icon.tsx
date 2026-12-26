const icons = {
  back: { box: 18, width: 2.2, path: 'M11.5 3.5 L6 9 L11.5 14.5' },
  close: { box: 18, width: 2.2, path: 'M4 4 L14 14 M14 4 L4 14' },
  search: { box: 20, width: 2, path: 'M3 8.5 a5.5 5.5 0 1 0 11 0 a5.5 5.5 0 1 0 -11 0 M12.8 12.8 L17 17' },
  bell: { box: 24, width: 2.2, path: 'M5 17 C7 15 6.5 12 7 9.5 A5 5 0 0 1 17 9.5 C17.5 12 17 15 19 17 Z M10 20.3 a2.3 2.3 0 0 0 4 0' },
  play: { box: 20, width: 2.6, path: 'M7 5 L14.5 10 L7 15 Z', filled: true },
  pause: { box: 20, width: 2.6, path: 'M6.5 4.5 V15.5 M13.5 4.5 V15.5' },
  microphone: { box: 24, width: 2, path: 'M5.5 11.5 a6.5 6.5 0 0 0 13 0 M12 18 V21' },
  forward: { box: 18, width: 2.6, path: 'M6.5 3.5 L12 9 L6.5 14.5' },
  send: { box: 24, width: 2.2, path: 'M12 19 V5 M6 11 L12 5 L18 11' },
  stop: { box: 24, width: 2.2, path: 'M7 7 H17 V17 H7 Z' },
  expand: { box: 20, width: 2.2, path: 'M3.5 7.5 V3.5 H7.5 M12.5 3.5 H16.5 V7.5 M16.5 12.5 V16.5 H12.5 M7.5 16.5 H3.5 V12.5' },
  shrink: { box: 20, width: 2.2, path: 'M3.5 7.5 H7.5 V3.5 M12.5 3.5 V7.5 H16.5 M16.5 12.5 H12.5 V16.5 M7.5 16.5 V12.5 H3.5' },
  speaker: { box: 24, width: 2, path: 'M4 9.5 H7.5 L12 5.5 V18.5 L7.5 14.5 H4 Z M15.5 9 a4.2 4.2 0 0 1 0 6 M18.2 6.5 a8 8 0 0 1 0 11' },
  silent: { box: 24, width: 2, path: 'M4 9.5 H7.5 L12 5.5 V18.5 L7.5 14.5 H4 Z M16 9.5 L21 14.5 M21 9.5 L16 14.5' },
} as const satisfies Record<string, { box: number; width: number; path: string; filled?: boolean }>;

export type IconName = keyof typeof icons;

export function Icon({ name, size }: { name: IconName; size?: number }) {
  const icon = icons[name];
  const filled = 'filled' in icon;
  return (
    <svg
      width={size ?? icon.box}
      height={size ?? icon.box}
      viewBox={`0 0 ${icon.box} ${icon.box}`}
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={icon.width}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icon.path} />
      {(name === 'speaker' || name === 'silent') && <path d="M4 9.5 H7.5 L12 5.5 V18.5 L7.5 14.5 H4 Z" fill="currentColor" />}
      {name === 'microphone' && <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />}
    </svg>
  );
}
