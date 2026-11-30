import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Info, QrCode, RotateCcw, Save, Store, Wallet } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/layout/app-shell";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { useSystemSettings } from "@/hooks/use-system-settings";
import { SYSTEM_SETTINGS_QUERY_KEY, systemSettingsApi } from "@/lib/system-settings-api";
import {
  defaultSepayConfig,
  defaultStoreBranding,
  VIETNAM_BANKS,
  type SepayConfig,
  type StoreBranding,
} from "@/services/store-settings";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Cài đặt hệ thống & Thanh toán — BookStock" },
      {
        name: "description",
        content:
          "Cấu hình tài khoản ngân hàng SePay, cổng thanh toán VietQR và thông tin nhà sách.",
      },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { user } = useAuth();
  const isAdmin = String(user?.role ?? "").toUpperCase() === "ADMIN";
  const queryClient = useQueryClient();
  const settingsQuery = useSystemSettings();
  const [activeTab, setActiveTab] = useState<"sepay" | "store">("sepay");
  const [sepayConfig, setSepayConfig] = useState<SepayConfig>(defaultSepayConfig);
  const [storeBranding, setStoreBranding] = useState<StoreBranding>(defaultStoreBranding);
  const [isSaving, setIsSaving] = useState(false);
  const [previewAmount, setPreviewAmount] = useState<number>(50000);
  const [testOrderCode, setTestOrderCode] = useState<string>("ORD-2025001");
  const currentTab = isAdmin ? activeTab : "store";

  useEffect(() => {
    if (!settingsQuery.data) return;
    setSepayConfig(settingsQuery.data.sepay);
    setStoreBranding(settingsQuery.data.branding);
  }, [settingsQuery.data]);

  const liveQrUrl = `https://qr.sepay.vn/img?bank=${encodeURIComponent(
    sepayConfig.bank,
  )}&acc=${encodeURIComponent(sepayConfig.accountNumber)}&template=${encodeURIComponent(
    sepayConfig.qrTemplate || "compact",
  )}&amount=${previewAmount}&des=${encodeURIComponent(testOrderCode)}`;

  const handleSaveSepay = async () => {
    if (!isAdmin) {
      toast.error("Chỉ quản trị viên mới có quyền thay đổi cấu hình SePay.");
      return;
    }
    if (!settingsQuery.data) {
      toast.error("Chưa tải được cấu hình từ máy chủ.");
      return;
    }
    if (!sepayConfig.accountNumber.trim()) {
      toast.error("Vui lòng nhập số tài khoản ngân hàng!");
      return;
    }
    if (!sepayConfig.accountName.trim()) {
      toast.error("Vui lòng nhập tên chủ tài khoản!");
      return;
    }
    setIsSaving(true);
    try {
      const saved = await systemSettingsApi.update({ sepay: sepayConfig });
      queryClient.setQueryData(SYSTEM_SETTINGS_QUERY_KEY, saved);
      await queryClient.invalidateQueries({ queryKey: ["sepay-config"] });
      setSepayConfig(saved.sepay);
      toast.success("Đã lưu cấu hình SePay dùng chung trên máy chủ.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không thể lưu cấu hình SePay.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetSepay = () => {
    if (!isAdmin || !settingsQuery.data) return;
    setSepayConfig(settingsQuery.data.sepay);
    toast.info("Đã khôi phục cấu hình SePay về giá trị đang lưu trên máy chủ.");
  };

  const handleSaveStore = async () => {
    if (!settingsQuery.data) {
      toast.error("Chưa tải được cấu hình từ máy chủ.");
      return;
    }
    if (!storeBranding.storeName.trim()) {
      toast.error("Tên cửa hàng không được để trống!");
      return;
    }
    setIsSaving(true);
    try {
      const saved = await systemSettingsApi.update({ branding: storeBranding });
      queryClient.setQueryData(SYSTEM_SETTINGS_QUERY_KEY, saved);
      setStoreBranding(saved.branding);
      toast.success("Đã lưu thông tin cửa hàng dùng chung trên máy chủ.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không thể lưu thông tin cửa hàng.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppShell>
      <PageContainer>
        {settingsQuery.isError ? (
          <p
            role="alert"
            className="mb-4 rounded-md border border-destructive/40 p-3 text-sm text-destructive"
          >
            Không thể tải cài đặt từ backend:{" "}
            {settingsQuery.error instanceof Error
              ? settingsQuery.error.message
              : "Lỗi không xác định"}
          </p>
        ) : null}
        <PageHeader
          title="Cài đặt hệ thống"
          description={
            isAdmin
              ? "Quản lý cấu hình thanh toán SePay VietQR, thông tin tài khoản ngân hàng và thông tin nhà sách."
              : "Quản lý thông tin cửa hàng và hóa đơn nhà sách."
          }
        />

        <Tabs
          value={currentTab}
          onValueChange={(value) => {
            if (value === "sepay" && !isAdmin) return;
            if (value === "sepay" || value === "store") setActiveTab(value);
          }}
          className="space-y-6"
        >
          <TabsList className={isAdmin ? "grid grid-cols-2 max-w-md" : "grid grid-cols-1 w-fit"}>
            {isAdmin && (
              <TabsTrigger value="sepay" className="gap-1.5 text-xs sm:text-sm">
                <Wallet className="h-4 w-4" /> Thanh toán SePay
              </TabsTrigger>
            )}
            <TabsTrigger value="store" className="gap-1.5 text-xs sm:text-sm">
              <Store className="h-4 w-4" /> Thông tin Cửa hàng
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: CẤU HÌNH SEPAY (CHỈ ADMIN) */}
          {isAdmin && (
            <TabsContent value="sepay" className="space-y-6">
              <div className="grid gap-6 lg:grid-cols-12">
                {/* Form cài đặt bên trái */}
                <Card className="lg:col-span-7 shadow-none">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-base flex items-center gap-2">
                          <Wallet className="h-5 w-5 text-primary" /> Cấu hình tài khoản SePay
                          (VietQR)
                        </CardTitle>
                        <CardDescription className="text-xs mt-1">
                          Tiền thanh toán sẽ chuyển <strong>trực tiếp 100%</strong> vào số tài khoản
                          này khi khách quét mã.
                        </CardDescription>
                      </div>
                      <Badge
                        variant="outline"
                        className="bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300"
                      >
                        Tự động gạch nợ
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="bank-select">Ngân hàng thụ hưởng</Label>
                      <Select
                        value={sepayConfig.bank}
                        onValueChange={(v) => setSepayConfig({ ...sepayConfig, bank: v })}
                      >
                        <SelectTrigger id="bank-select">
                          <SelectValue placeholder="Chọn ngân hàng..." />
                        </SelectTrigger>
                        <SelectContent className="max-h-60">
                          {VIETNAM_BANKS.map((b) => (
                            <SelectItem key={b.code} value={b.code}>
                              {b.shortName} — {b.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="account-num">Số tài khoản ngân hàng (STK)</Label>
                        <Input
                          id="account-num"
                          value={sepayConfig.accountNumber}
                          onChange={(e) =>
                            setSepayConfig({ ...sepayConfig, accountNumber: e.target.value.trim() })
                          }
                          placeholder="Ví dụ: 00977512982"
                          className="font-mono font-medium"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="account-name">Tên chủ tài khoản</Label>
                        <Input
                          id="account-name"
                          value={sepayConfig.accountName}
                          onChange={(e) =>
                            setSepayConfig({
                              ...sepayConfig,
                              accountName: e.target.value.toUpperCase(),
                            })
                          }
                          placeholder="Ví dụ: PHAM TRUNG NGUYEN"
                          className="uppercase font-medium"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="qr-template">Mẫu giao diện VietQR</Label>
                      <Select
                        value={sepayConfig.qrTemplate || "compact"}
                        onValueChange={(v: any) =>
                          setSepayConfig({ ...sepayConfig, qrTemplate: v })
                        }
                      >
                        <SelectTrigger id="qr-template">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="compact">
                            Gọn gàng (Compact - Khuyên dùng cho POS)
                          </SelectItem>
                          <SelectItem value="compact2">Compact 2 (Kèm Logo ngân hàng)</SelectItem>
                          <SelectItem value="qr_only">
                            Chỉ mã QR (QR Only - Thích hợp in hóa đơn K80)
                          </SelectItem>
                          <SelectItem value="default">Đầy đủ thông tin (Default)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="rounded-lg bg-blue-50 dark:bg-blue-950/40 p-3 text-xs text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-800 flex items-start gap-2">
                      <Info className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>
                        Cấu hình dùng chung trên máy chủ sẽ cập nhật mã QR tại màn hình{" "}
                        <strong>Bán lẻ POS</strong>, <strong>In hóa đơn K80</strong> và{" "}
                        <strong>Chi tiết đơn hàng</strong> sẽ tự động cập nhật ngay lập tức theo tài
                        khoản của bạn.
                      </span>
                    </div>
                  </CardContent>
                  <CardFooter className="flex justify-between border-t pt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleResetSepay}
                      disabled={!settingsQuery.data || isSaving}
                    >
                      <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Hủy thay đổi
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleSaveSepay}
                      disabled={!settingsQuery.data || isSaving}
                    >
                      <Save className="mr-1.5 h-3.5 w-3.5" /> Lưu cấu hình
                    </Button>
                  </CardFooter>
                </Card>

                {/* Live Preview bên phải */}
                <Card className="lg:col-span-5 shadow-none bg-muted/20">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <QrCode className="h-4 w-4 text-primary" /> Xem trước mã VietQR (Live
                        Preview)
                      </span>
                      <Badge variant="secondary" className="text-[11px]">
                        {sepayConfig.bank}
                      </Badge>
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Quét thử bằng App Ngân hàng bất kỳ trên điện thoại để kiểm tra thông tin người
                      nhận.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-center">
                    <div className="inline-block p-2 bg-white rounded-xl shadow-sm border border-gray-200 mx-auto">
                      <img
                        src={liveQrUrl}
                        alt="VietQR Live Preview"
                        className="w-48 h-48 object-contain mx-auto rounded"
                      />
                    </div>

                    <div className="text-xs space-y-1 bg-background p-3 rounded-lg border text-left">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Ngân hàng:</span>
                        <span className="font-bold text-foreground">{sepayConfig.bank}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Số tài khoản:</span>
                        <span className="font-mono font-bold text-foreground">
                          {sepayConfig.accountNumber}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Chủ tài khoản:</span>
                        <span className="font-bold text-primary">{sepayConfig.accountName}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Nội dung mẫu:</span>
                        <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                          {testOrderCode}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="space-y-1 text-left">
                        <Label className="text-[11px] text-muted-foreground">
                          Số tiền thử nghiệm
                        </Label>
                        <Input
                          type="number"
                          min="10000"
                          step="10000"
                          value={previewAmount}
                          onChange={(e) => setPreviewAmount(Number(e.target.value) || 0)}
                          className="h-8 text-xs font-semibold"
                        />
                      </div>
                      <div className="space-y-1 text-left">
                        <Label className="text-[11px] text-muted-foreground">Mã đơn test</Label>
                        <Input
                          value={testOrderCode}
                          onChange={(e) => setTestOrderCode(e.target.value.trim().toUpperCase())}
                          className="h-8 text-xs font-mono font-semibold"
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          )}

          {/* TAB 2: THÔNG TIN CỬA HÀNG & IN BILL */}
          <TabsContent value="store" className="space-y-6">
            <Card className="max-w-2xl shadow-none">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Store className="h-5 w-5 text-primary" /> Thông tin Nhà sách & Hóa đơn in K80
                </CardTitle>
                <CardDescription className="text-xs">
                  Thông tin này sẽ được in ở phần đầu và chân trang trên hóa đơn nhiệt K80 tại quầy
                  POS.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="store-name">Tên cửa hàng / Nhà sách</Label>
                  <Input
                    id="store-name"
                    value={storeBranding.storeName}
                    onChange={(e) =>
                      setStoreBranding({ ...storeBranding, storeName: e.target.value })
                    }
                    placeholder="NHÀ SÁCH BOOKSTOCK"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="store-address">Địa chỉ hiển thị trên hóa đơn</Label>
                  <Input
                    id="store-address"
                    value={storeBranding.address}
                    onChange={(e) =>
                      setStoreBranding({ ...storeBranding, address: e.target.value })
                    }
                    placeholder="Số 123 Đường Sách, Q.1, TP. Hồ Chí Minh"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="store-hotline">Hotline</Label>
                    <Input
                      id="store-hotline"
                      value={storeBranding.hotline}
                      onChange={(e) =>
                        setStoreBranding({ ...storeBranding, hotline: e.target.value })
                      }
                      placeholder="1900 6868"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="store-website">Website</Label>
                    <Input
                      id="store-website"
                      value={storeBranding.website}
                      onChange={(e) =>
                        setStoreBranding({ ...storeBranding, website: e.target.value })
                      }
                      placeholder="bookstock.vn"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="store-footer">Lời cảm ơn dưới chân hóa đơn</Label>
                  <Input
                    id="store-footer"
                    value={storeBranding.footerNote}
                    onChange={(e) =>
                      setStoreBranding({ ...storeBranding, footerNote: e.target.value })
                    }
                    placeholder="Xin cảm ơn Quý khách & Hẹn gặp lại!"
                  />
                </div>
              </CardContent>
              <CardFooter className="flex justify-end border-t pt-4">
                <Button
                  size="sm"
                  onClick={handleSaveStore}
                  disabled={!settingsQuery.data || isSaving}
                >
                  <Save className="mr-1.5 h-3.5 w-3.5" /> Lưu thông tin cửa hàng
                </Button>
              </CardFooter>
            </Card>
          </TabsContent>
        </Tabs>
      </PageContainer>
    </AppShell>
  );
}
