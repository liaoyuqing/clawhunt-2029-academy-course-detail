const SESSION_LABEL: Record<string, string> = {
  "SESSION-0109": "2027-01-09 周六 14:00-17:00 · A 座 3F 创新厅",
  "SESSION-0116": "2027-01-16 周六 09:30-12:30 · B 座 2F 路演厅",
  "SESSION-0123": "2027-01-23 周六 14:00-17:00 · A 座 3F 创新厅",
};

Page({
  data: {
    mode: "signup",
    title: "确认报名",
    sessionText: "待选择课期",
    submitLabel: "提交报名",
    note: "提交后席位将保留 30 分钟，请在「我的课程」完成签到准备。",
  },

  onLoad(query: Record<string, string>) {
    const mode = query && query.mode === "waitlist" ? "waitlist" : "signup";
    const sessionId = (query && query.session_id) || "";
    this.setData({
      mode,
      title: mode === "waitlist" ? "确认加入候补" : "确认报名",
      submitLabel: mode === "waitlist" ? "提交候补" : "提交报名",
      sessionText: SESSION_LABEL[sessionId] || "待选择课期",
      note: mode === "waitlist"
        ? "候补按提交顺序递补，名额释放后会通过服务通知提醒。"
        : "提交后席位将保留 30 分钟，请在「我的课程」完成签到准备。",
    });
  },

  onSubmit() {
    console.info("[academy] checkout submit mode=" + this.data.mode);
    wx.showToast({ title: this.data.mode === "waitlist" ? "已进入候补" : "报名成功", icon: "success" });
    setTimeout(() => wx.navigateBack({ delta: 1 }), 800);
  },
});
