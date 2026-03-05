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

// 垂直对齐映射：table 的 valign 属性
const VERTICAL_ALIGNMENT_MAP: Record<'top' | 'middle' | 'bottom' | 'stretch', 'top' | 'middle' | 'bottom'> = {
  top: 'top',
  middle: 'middle',
  bottom: 'bottom',
  stretch: 'top', // stretch 模式需要特殊处理
};

const COLUMN_WORD_WRAP: CSSProperties = {
  wordWrap: 'break-word',
  wordBreak: 'break-word',
  overflowWrap: 'break-word',
};

/** 计算列的宽度（用于 table 布局） */
function getColumnWidth(
  fixedWidths: z.infer<typeof FIXED_WIDTHS_SCHEMA> | undefined,
  index: number,
  columnsCount: number
): string {
  const fixedW = fixedWidths?.[index];

  // 如果没有固定宽度，均分所有列
  if (fixedW == null) {
    // 计算每列的宽度百分比
    const equalWidth = 100 / columnsCount;
    // 最后一列使用剩余宽度，确保总和为 100%
    if (index === columnsCount - 1) {
      const previousColumnsWidth = equalWidth * (columnsCount - 1);
      const remainingWidth = 100 - previousColumnsWidth;
      return `${remainingWidth.toFixed(2)}%`;
    }
    return `${equalWidth.toFixed(2)}%`;
  }

  const inUse = (fixedWidths ?? []).slice(0, columnsCount).filter((v): v is number => v != null);
  const usePercentage = inUse.length > 0 && inUse.every((v) => v <= 100);

  if (usePercentage) {
    const maxVal = Math.max(...inUse);
    if (fixedW === maxVal) {
      // 大列铺满剩余，计算剩余百分比
      const fixedTotal = inUse.filter((v) => v !== maxVal).reduce((sum, v) => sum + v, 0);
      const remainingPercent = 100 - fixedTotal;
      return `${remainingPercent.toFixed(2)}%`;
    }
    return `${fixedW}%`;
  }
  return `${fixedW}px`;
}

export function ColumnsContainer({ style, columns, props }: ColumnsContainerProps) {
  const wStyle: CSSProperties = {
    width: '100%',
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

  // 计算列间距的 padding（左右各一半）
  const gapPadding = blockProps.columnsGap / 2;

  return (
    <div style={wStyle}>
      <table
        width="100%"
        cellPadding="0"
        cellSpacing="0"
        border={0}
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          display: 'table',
        }}
      >
        <tbody>
          <tr>
            {Array.from({ length: columnsCount }, (_, i) => (
              <ColumnCell key={i} index={i} props={blockProps} columns={columns} gapPadding={gapPadding} />
            ))}
          </tr>
        </tbody>
      </table>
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
  gapPadding: number;
};

function ColumnCell({ index, props, columns, gapPadding }: ColumnCellProps) {
  const contentAlignment = props?.contentAlignment ?? ColumnsContainerPropsDefaults.contentAlignment;
  const columnsCount = props?.columnsCount ?? ColumnsContainerPropsDefaults.columnsCount;

  const columnWidth = getColumnWidth(props.fixedWidths, index, columnsCount);
  const isStretch = contentAlignment === 'stretch';
  const valign = VERTICAL_ALIGNMENT_MAP[contentAlignment];

  // 计算 padding：第一列只有右边距，最后一列只有左边距，中间列左右都有
  const paddingLeft = index === 0 ? 0 : gapPadding;
  const paddingRight = index === columnsCount - 1 ? 0 : gapPadding;

  const tdStyle: CSSProperties = {
    width: columnWidth,
    padding: `0 ${paddingRight}px 0 ${paddingLeft}px`,
    verticalAlign: valign,
    ...COLUMN_WORD_WRAP,
  };

  const children = (columns && columns[index]) ?? null;

  // 如果是 stretch 模式，需要嵌套 table 来实现高度拉伸
  if (isStretch) {
    return (
      <td
        width={columnWidth}
        valign="top"
        style={tdStyle}
      >
        <table
          width="100%"
          cellPadding="0"
          cellSpacing="0"
          border={0}
          style={{
            width: '100%',
            height: '100%',
            borderCollapse: 'collapse',
          }}
        >
          <tbody>
            <tr>
              <td valign="top" style={{ height: '100%', ...COLUMN_WORD_WRAP }}>
                {children}
              </td>
            </tr>
          </tbody>
        </table>
      </td>
    );
  }

  return (
    <td
      width={columnWidth}
      valign={valign}
      style={tdStyle}
    >
      {children}
    </td>
  );
}
