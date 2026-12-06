import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SIGNUP_STATES } from "../miniprogram/domain/signup";

const wxml = readFileSync(
  new URL("../miniprogram/pages/academy/course/detail/index.wxml", import.meta.url),
  "utf8",
);
const wxss = readFileSync(
  new URL("../miniprogram/pages/academy/course/detail/index.wxss", import.meta.url),
  "utf8",
);

describe("detail template", () => {
  it("企业区块由 hasCompany 控制，没有能力卡时不渲染", () => {
    expect(wxml).toContain('<view class="company" wx:if="{{instructor.hasCompany}}" id="instructor-company">');
    expect(wxml).not.toMatch(/class="company"[^>]*wx:else/);
  });

  it("底部按钮文案来自 signup.label，disabled 来自 !signup.enabled", () => {
    expect(wxml).toContain("disabled=\"{{!signup.enabled}}\"");
    expect(wxml).toContain("{{signup.label}}");
    expect(wxml).toContain("is-disabled");
    expect(wxml).toContain("is-enabled");
  });

  it("12 种状态的文案都来自同一张状态表", () => {
    const source = readFileSync(
      new URL("../miniprogram/domain/signup.ts", import.meta.url),
      "utf8",
    );
    for (const state of SIGNUP_STATES) {
      expect(source).toContain(state + ": {");
    }
    expect(source).toContain("label: \"立即报名\"");
    expect(source).toContain("label: \"加入候补\"");
    expect(source).toContain("label: \"本期权益已用完\"");
  });

  it("页面为固定底栏预留了底部内边距", () => {
    expect(wxss).toMatch(/\.page \{[^}]*padding-bottom: calc\(190rpx \+ env\(safe-area-inset-bottom\)\)/s);
    expect(wxss).toMatch(/\.actionbar \{[^}]*position: fixed/s);
  });

  it("富文本图片宽度自适应，不固定像素宽度", () => {
    const source = readFileSync(
      new URL("../miniprogram/domain/course-view.ts", import.meta.url),
      "utf8",
    );
    expect(source).toContain("width:100%;height:auto;display:block");
    expect(wxml).toContain("nodes=\"{{introNodes}}\"");
  });
});
