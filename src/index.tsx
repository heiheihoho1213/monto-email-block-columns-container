import React, { CSSProperties } from 'react';
import { z } from 'zod';

const COLOR_SCHEMA = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .nullable()
  .optional();

const PADDING_SCHEMA = z
  .object({
    top: z.number(),
    bottom: z.number(),
    right: z.number(),
    left: z.number(),
  })
  .optional()
  .nullable();

const FIXED_WIDTHS_SCHEMA = z
  .tuple([
    z.number().nullish(),
    z.number().nullish(),
    z.number().nullish(),
    z.number().nullish(),
  ])
  .optional()
  .nullable();

const getPadding = (padding: z.infer<typeof PADDING_SCHEMA>) =>
  padding ? `${padding.top}px ${padding.right}px ${padding.bottom}px ${padding.left}px` : undefined;

export const ColumnsContainerPropsSchema = z.object({
  style: z
    .object({
      backgroundColor: COLOR_SCHEMA,
      padding: PADDING_SCHEMA,
    })
    .optional()
    .nullable(),
  props: z
    .object({
      fixedWidths: FIXED_WIDTHS_SCHEMA,
      columnsCount: z
        .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)])
        .optional()
        .nullable(),
      columnsGap: z.number().optional().nullable(),
      contentAlignment: z.enum(['top', 'middle', 'bottom', 'stretch']).optional().nullable(),
    })
    .optional()
    .nullable(),
});

type TColumn = JSX.Element | JSX.Element[] | null;
export type ColumnsContainerProps = z.infer<typeof ColumnsContainerPropsSchema> & {
  columns?: TColumn[];
};

const ColumnsContainerPropsDefaults = {
  columnsCount: 2,
  columnsGap: 0,
  contentAlignment: 'middle',
} as const;

const CONTENT_ALIGNMENT_MAP: Record<'top' | 'middle' | 'bottom' | 'stretch', 'flex-start' | 'center' | 'flex-end' | 'stretch'> = {
  top: 'flex-start',
  middle: 'center',
  bottom: 'flex-end',
  stretch: 'stretch',
};

const COLUMN_WORD_WRAP: CSSProperties = {
  wordWrap: 'break-word',
  wordBreak: 'break-word',
  overflowWrap: 'break-word',
};

/** 不等分比例时：小列 0 0 X%，大列 flex: 1 1 0 铺满剩余宽度；数值 <=100 视为百分比 */
function getColumnFlex(
  fixedWidths: z.infer<typeof FIXED_WIDTHS_SCHEMA> | undefined,
  index: number,
  columnsCount: number
): string {
  const fixedW = fixedWidths?.[index];
  if (fixedW == null) return '1 1 0';
  const inUse = (fixedWidths ?? []).slice(0, columnsCount).filter((v): v is number => v != null);
  const usePercentage = inUse.length > 0 && inUse.every((v) => v <= 100);
  if (usePercentage) {
    const maxVal = Math.max(...inUse);
    if (fixedW === maxVal) return '1 1 0'; // 大列铺满剩余
    return `0 0 ${fixedW}%`;
  }
  return `0 0 ${fixedW}px`;
}

export function ColumnsContainer({ style, columns, props }: ColumnsContainerProps) {
  const wStyle: CSSProperties = {
    width: '100%',
    minWidth: 0,
    boxSizing: 'border-box',
    backgroundColor: style?.backgroundColor ?? undefined,
    padding: getPadding(style?.padding),
  };

  const columnsCount = props?.columnsCount ?? ColumnsContainerPropsDefaults.columnsCount;
  const blockProps = {
    columnsCount,
    columnsGap: props?.columnsGap ?? ColumnsContainerPropsDefaults.columnsGap,
    contentAlignment: props?.contentAlignment ?? ColumnsContainerPropsDefaults.contentAlignment,
    fixedWidths: props?.fixedWidths,
  };

  const isStretch = blockProps.contentAlignment === 'stretch';
  const flexRowStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'row',
    width: '100%',
    minWidth: 0,
    gap: blockProps.columnsGap,
    alignItems: CONTENT_ALIGNMENT_MAP[blockProps.contentAlignment],
    ...(isStretch && { alignSelf: 'stretch', minHeight: 0 }),
  };

  return (
    <div style={wStyle}>
      <div style={flexRowStyle}>
        {Array.from({ length: 4 }, (_, i) => (
          <ColumnCell key={i} index={i} props={blockProps} columns={columns} />
        ))}
      </div>
    </div>
  );
}

type BlockProps = {
  fixedWidths: z.infer<typeof FIXED_WIDTHS_SCHEMA>;
  columnsCount: 1 | 2 | 3 | 4;
  columnsGap: number;
  contentAlignment: 'top' | 'middle' | 'bottom' | 'stretch';
};

type ColumnCellProps = {
  props: BlockProps;
  index: number;
  columns?: TColumn[];
};

function ColumnCell({ index, props, columns }: ColumnCellProps) {
  const contentAlignment = props?.contentAlignment ?? ColumnsContainerPropsDefaults.contentAlignment;
  const columnsCount = props?.columnsCount ?? ColumnsContainerPropsDefaults.columnsCount;

  if (index >= columnsCount) {
    return null;
  }

  const flexVal = getColumnFlex(props.fixedWidths, index, columnsCount);
  const isStretch = contentAlignment === 'stretch';
  const flexStyle: CSSProperties = {
    boxSizing: 'content-box',
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    flex: flexVal,
    ...(isStretch ? { minHeight: 0 } : { justifyContent: CONTENT_ALIGNMENT_MAP[contentAlignment] as 'flex-start' | 'center' | 'flex-end' }),
    ...COLUMN_WORD_WRAP,
  };

  const children = (columns && columns[index]) ?? null;
  return <div style={flexStyle}>{children}</div>;
}
