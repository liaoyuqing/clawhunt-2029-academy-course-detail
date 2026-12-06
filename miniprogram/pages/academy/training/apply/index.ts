Page({
  data: {
    submitted: false,
  },

  onSubmit() {
    this.setData({ submitted: true });
    wx.showToast({ title: "申请已提交", icon: "success" });
  },
});
