// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MixedText } from "@/components/ui/lang";

afterEach(cleanup);

const koSpans = (html: HTMLElement) => [...html.querySelectorAll('span[lang="ko"]')].map((s) => s.textContent);

describe("MixedText", () => {
  it("wraps each Korean run in lang=ko and leaves Nepali as is", () => {
    const { container } = render(<p><MixedText text="받침 पछि ‘ㅇ’ बाट सुरु हुने अक्षर" /></p>);
    expect(koSpans(container)).toEqual(["받침", "ㅇ"]);
    expect(container.textContent).toBe("받침 पछि ‘ㅇ’ बाट सुरु हुने अक्षर");
  });

  it("keeps a multi-word Korean phrase together and leaves punctuation outside", () => {
    const { container } = render(<p><MixedText text="निर्देशन (-(으)세요, -지 마세요)" /></p>);
    expect(koSpans(container)).toEqual(["으", "세요", "지 마세요"]);
    expect(container.textContent).toBe("निर्देशन (-(으)세요, -지 마세요)");
  });

  it("renders plain Nepali, empty and missing text without extra markup", () => {
    expect(render(<p><MixedText text="सिधै हङ्गुलबाट" /></p>).container.innerHTML).toBe("<p>सिधै हङ्गुलबाट</p>");
    cleanup();
    expect(render(<p><MixedText text={null} /></p>).container.innerHTML).toBe("<p></p>");
  });
});
