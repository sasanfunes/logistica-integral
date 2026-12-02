import { describe, expect, it } from 'vitest';
import { HOME_PATH, isPublicPath, safeNextPath, signInPathFor } from './paths';

describe('safeNextPath', () => {
  it('keeps same-site paths with query and hash', () => {
    expect(safeNextPath('/administracion/camiones?pagina=2#lista')).toBe(
      '/administracion/camiones?pagina=2#lista',
    );
  });

  it.each([
    ['https://evil.example/x'],
    ['//evil.example/x'],
    ['/\\evil.example'],
    ['javascript:alert(1)'],
    ['/%0d%0aSet-Cookie:x'.replace('%0d%0a', '\r\n')],
    [''],
    [null],
    [undefined],
  ])('rejects %j', (raw) => {
    expect(safeNextPath(raw)).toBe(HOME_PATH);
  });

  it('does not send users back to the sign-in pages', () => {
    expect(safeNextPath('/acceso')).toBe(HOME_PATH);
    expect(safeNextPath('/acceso/recuperar')).toBe(HOME_PATH);
    expect(safeNextPath('/acceso/nueva-contrasena')).toBe('/acceso/nueva-contrasena');
  });
});

describe('isPublicPath', () => {
  it('allows only the public pages', () => {
    expect(isPublicPath('/')).toBe(true);
    expect(isPublicPath('/acceso')).toBe(true);
    expect(isPublicPath('/auth/confirm')).toBe(true);
    expect(isPublicPath('/pwa-icon/192')).toBe(true);
    expect(isPublicPath('/inicio')).toBe(false);
    expect(isPublicPath('/acceso/nueva-contrasena')).toBe(false);
    expect(isPublicPath('/administracion/sitios')).toBe(false);
    expect(isPublicPath('/accesox')).toBe(false);
  });
});

describe('signInPathFor', () => {
  it('remembers where the user was going', () => {
    expect(signInPathFor('/administracion/sitios?q=a')).toBe(
      '/acceso?siguiente=%2Fadministracion%2Fsitios%3Fq%3Da',
    );
    expect(signInPathFor('/inicio')).toBe('/acceso');
    expect(signInPathFor('//evil.example')).toBe('/acceso');
  });
});
