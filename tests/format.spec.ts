import { describe, expect, it } from "vitest";
import {
  formatAverage,
  formatCount,
  formatDuration,
  formatRemaining,
  formatReviewScore,
  formatSessionWindow,
  formatStars,
  formatWaitlist,
} from "../miniprogram/domain/format";

describe("format", () => {
  it("把分钟格式化为中文时长", () => {
    expect(formatDuration(0)).toBe("0 分钟");
    expect(formatDuration(45)).toBe("45 分钟");
    expect(formatDuration(60)).toBe("1 小时");
    expect(formatDuration(90)).toBe("1 小时 30 分钟");
    expect(formatDuration(240)).toBe("4 小时");
    expect(formatDuration(-5)).toBe("0 分钟");
    expect(formatDuration(89.6)).toBe("1 小时 30 分钟");
  });

  it("课期显示日期、中文星期与起止时间", () => {
    expect(formatSessionWindow("2027-01-09T14:00:00+08:00", "2027-01-09T17:00:00+08:00")).toBe(
      "2027-01-09 周六 14:00-17:00",
    );
    expect(formatSessionWindow("2027-01-16T09:30:00+08:00", "2027-01-16T12:30:00+08:00")).toBe(
      "2027-01-16 周六 09:30-12:30",
    );
    expect(formatSessionWindow("", "")).toBe("时间待定");
    expect(formatSessionWindow("2027-13-40T99:99:00+08:00", "x")).toBe("时间待定");
  });

  it("剩余名额与候补人数在 0 时切换到满态文案", () => {
    expect(formatRemaining(6)).toBe("剩余 6 个名额");
    expect(formatRemaining(0)).toBe("本期已满");
    expect(formatWaitlist(3)).toBe("候补 3 人");
    expect(formatWaitlist(0)).toBe("暂无候补");
  });

  it("评分显示一位小数并被限制在 0 到 5", () => {
    expect(formatAverage(4.66)).toBe("4.7");
    expect(formatAverage(7)).toBe("5.0");
    expect(formatAverage(-1)).toBe("0.0");
    expect(formatReviewScore(5)).toBe("5.0 分");
    expect(formatStars(5)).toBe("★★★★★");
    expect(formatStars(3)).toBe("★★★☆☆");
    expect(formatCount(128)).toBe("128 条评价");
  });
});
