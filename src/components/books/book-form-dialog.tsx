import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { bookApi, mapBookApiItem } from "@/lib/book-api";
import { bookFormSchema, type BookFormValues as FormValues } from "@/lib/book-form-schema";
import { useCategories, useWarehouses } from "@/hooks/use-store";
import type { Book } from "@/types";

interface BookFormDialogProps {
  trigger: ReactNode;
  book?: Book;
}

export function BookFormDialog({ trigger, book }: BookFormDialogProps) {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const categories = useCategories().map((category) => category.name);
  const warehouses = useWarehouses().filter((w) => w.isActive);
  const [initialWarehouseId, setInitialWarehouseId] = useState<string>("");
  const queryClient = useQueryClient();

  const defaultWarehouse = warehouses.find((w) => w.isDefault) ?? warehouses[0];
  const effectiveWarehouseId = initialWarehouseId || defaultWarehouse?.id || "";

  const form = useForm<FormValues>({
    resolver: zodResolver(bookFormSchema),
    defaultValues: {
      title: book?.title ?? "",
      author: book?.author ?? "",
      category: book?.category ?? "",
      purchasePrice: book?.purchasePrice ?? 0,
      sellingPrice: book?.sellingPrice ?? 0,
      stock: book?.stock ?? 0,
      minStock: book?.minStock ?? 0,
    },
  });

  useEffect(() => {
    if (book && book.category) {
      form.setValue("category", book.category);
    }
  }, [book, form]);

  const onSubmit = async (values: FormValues) => {
    setSubmitting(true);
    try {
      const basePayload = {
        title: values.title,
        author: values.author,
        category: values.category,
        purchasePrice: Number(values.purchasePrice),
        sellingPrice: Number(values.sellingPrice),
        minStock: Number(values.minStock),
      };

      const saved = book
        ? await bookApi.update(book.id, basePayload)
        : await bookApi.create({
            ...basePayload,
            stock: Number(values.stock),
            ...(effectiveWarehouseId ? { warehouseId: Number(effectiveWarehouseId) } : {}),
          });
      mapBookApiItem(saved);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["books"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory-summary"] }),
      ]);

      setOpen(false);
      toast.success(book ? "Cập nhật sách thành công" : "Thêm sách thành công");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không thể lưu sách");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{book ? "Chỉnh sửa sách" : "Thêm sách mới"}</DialogTitle>
          <DialogDescription>Thông tin cơ bản và giá bán của đầu sách.</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
            <section className="space-y-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Thông tin sách
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Tên sách <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="Nhập tên sách" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="author"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Tác giả <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="Nhập tác giả" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Danh mục <span className="text-destructive">*</span>
                      </FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Chọn danh mục" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {categories.map((c) => (
                            <SelectItem key={c} value={c}>
                              {c}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </section>

            <section className="space-y-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Giá & tồn kho
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="purchasePrice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Giá nhập (₫)</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="sellingPrice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Giá bán (₫)</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="stock"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{book ? "Tổng tồn 3 kho" : "Tồn kho ban đầu"}</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} disabled={Boolean(book)} {...field} />
                      </FormControl>
                      {book ? (
                        <p className="text-[11px] text-muted-foreground">
                          {book.warehouseStocks && book.warehouseStocks.length > 0
                            ? book.warehouseStocks
                                .map((ws) => `${ws.warehouseCode}: ${ws.stock}`)
                                .join(" · ")
                            : "Thay đổi tồn kho qua Nhập / Xuất / Chuyển / Kiểm kê."}
                        </p>
                      ) : null}
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {!book && warehouses.length > 0 ? (
                  <div className="space-y-2">
                    <FormLabel>Kho nhận tồn ban đầu</FormLabel>
                    <Select
                      value={effectiveWarehouseId}
                      onValueChange={(v) => setInitialWarehouseId(v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Chọn kho" />
                      </SelectTrigger>
                      <SelectContent>
                        {warehouses.map((w) => (
                          <SelectItem key={w.id} value={w.id}>
                            {w.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}
                <FormField
                  control={form.control}
                  name="minStock"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tồn tối thiểu</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </section>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Đang lưu..." : "Lưu"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
