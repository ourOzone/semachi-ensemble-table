import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useHideWhileTyping } from './keyboard-sheet';

// 휴대폰에서 글자를 쓰는 동안 아래 버튼("다음" 등)을 숨기는지 (팀 추가·날적이·공지)
// 베타 의견 (2026-12-02): 갤럭시 S26·폴드7에서 키보드를 내려도 입력칸의 포커스가 남아 버튼이 다시 나오지 않았다

class FakeVisualViewport extends EventTarget {
    height = 844;
    offsetTop = 0;
    pageTop = 0;
    /** 레이아웃 영역 높이 (키보드가 페이지 전체 높이를 줄이는 브라우저면 함께 줄어든다) */
    set(height: number, innerHeight = 844) {
        this.height = height;
        Object.defineProperty(window, 'innerHeight', { configurable: true, value: innerHeight });
        this.dispatchEvent(new Event('resize'));
    }
}

function install(viewport: FakeVisualViewport | undefined) {
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });
}

/** 터치 화면인지 (pointer: coarse) */
function touch(matches: boolean) {
    vi.spyOn(window, 'matchMedia').mockImplementation(
        (query: string) =>
            ({
                matches: query === '(pointer: coarse)' && matches,
                media: query,
                addEventListener: () => {},
                removeEventListener: () => {},
            }) as unknown as MediaQueryList,
    );
}

describe('useHideWhileTyping', () => {
    let viewport: FakeVisualViewport;
    beforeEach(() => {
        viewport = new FakeVisualViewport();
        install(viewport);
        touch(true);
    });
    afterEach(() => {
        install(undefined);
        vi.restoreAllMocks();
    });

    it('입력칸을 누르면 키보드가 올라오기 전부터 숨기고, 키보드를 내리면 포커스가 남아 있어도 다시 보인다', () => {
        const { result, rerender } = renderHook(({ editing }) => useHideWhileTyping(editing), {
            initialProps: { editing: false },
        });
        expect(result.current).toBe(false);

        // 입력칸 포커스 (키보드는 아직)
        rerender({ editing: true });
        expect(result.current).toBe(true);

        // 키보드가 열림 (보이는 영역 아래 330px가 가려짐)
        act(() => viewport.set(514));
        expect(result.current).toBe(true);

        // 안드로이드: 뒤로 가기·키보드 내리기 버튼 → 키보드만 닫히고 포커스는 그대로
        act(() => viewport.set(844));
        expect(result.current).toBe(false);

        // 같은 입력칸을 다시 눌러 키보드가 다시 열림 (포커스 이벤트 없음)
        act(() => viewport.set(514));
        expect(result.current).toBe(true);

        // 포커스가 빠지면 보인다
        act(() => viewport.set(844));
        rerender({ editing: false });
        expect(result.current).toBe(false);

        // 다시 쓰기 시작하면 처음처럼 키보드가 올라오기 전부터 숨긴다
        rerender({ editing: true });
        expect(result.current).toBe(true);
    });

    it('키보드가 페이지 전체 높이를 줄이는 브라우저(가려진 높이 0)도 보이는 영역이 줄어든 것으로 알아본다', () => {
        const { result, rerender } = renderHook(({ editing }) => useHideWhileTyping(editing), {
            initialProps: { editing: true },
        });
        act(() => viewport.set(514, 514));
        expect(result.current).toBe(true);

        act(() => viewport.set(844, 844));
        expect(result.current).toBe(false);

        // 조금(주소창 등) 줄어든 것은 키보드로 보지 않는다
        rerender({ editing: false });
        rerender({ editing: true });
        act(() => viewport.set(780, 780));
        expect(result.current).toBe(true); // 키보드를 아직 못 봤으니 포커스 기준으로 숨김
    });

    it('키보드를 알아볼 수 없는 기기(visualViewport 없음)는 포커스가 있는 동안 숨긴다', () => {
        install(undefined);
        const { result, rerender } = renderHook(({ editing }) => useHideWhileTyping(editing), {
            initialProps: { editing: true },
        });
        expect(result.current).toBe(true);
        rerender({ editing: false });
        expect(result.current).toBe(false);
    });

    it('터치 화면이 아니면(PC) 포커스만으로는 숨기지 않는다', () => {
        touch(false);
        const { result } = renderHook(() => useHideWhileTyping(true));
        expect(result.current).toBe(false);
    });
});
