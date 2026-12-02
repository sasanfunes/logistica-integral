import { describe, expect, it } from 'vitest';
import { nodeText } from './node-text';

function Badge({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <span>{children}</span>;
}

describe('nodeText', () => {
  it('collects the text of nested elements and components', () => {
    const text = (node: React.ReactNode): string => nodeText(node).replace(/\s+/g, ' ').trim();
    expect(
      text(
        <>
          <b>PRUEBA-02A</b> · <Badge>En mantenimiento</Badge> {12}
          {false}
          {null}
        </>,
      ),
    ).toBe('PRUEBA-02A · En mantenimiento 12');
  });
});
