Page({
  data: {
    benefits: ["每月 2 次学院课程权益", "企业能力卡与资源对接", "专属助教与课件回放"],
  },

  onJoin() {
    wx.showToast({ title: "请联系会员顾问开通", icon: "none" });
  },
});
