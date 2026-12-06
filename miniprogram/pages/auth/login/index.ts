Page({
  data: {
    courseTitle: "客户成功实战工作坊：从服务动作到续约结果",
  },

  onLoad(query: Record<string, string>) {
    if (query && query.course_title) {
      this.setData({ courseTitle: query.course_title });
    }
  },

  onAllow() {
    console.info("[academy] auth_login allow");
    wx.navigateBack({ delta: 1 });
  },

  onLater() {
    wx.navigateBack({ delta: 1 });
  },
});
