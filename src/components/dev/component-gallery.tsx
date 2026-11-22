"use client";

import { Headphones, Sparkles } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog, Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { DisabledAction } from "@/components/ui/disabled-action";
import { Checkbox, Field, Input, Select, Textarea, describedBy } from "@/components/ui/form";
import { Ko, KoreanDisplay } from "@/components/ui/lang";
import { Notice } from "@/components/ui/notice";
import { ProgressBar } from "@/components/ui/progress";
import { ProgressRing } from "@/components/ui/progress-ring";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { SwitchField } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

/**
 * Development-only gallery of UI primitives for visual review (light/dark, mobile/desktop).
 * Sample text here is illustrative UI copy, not learning content. Not available in production.
 */
export function ComponentGallery() {
  const [switchOn, setSwitchOn] = useState(true);
  const [confirmed, setConfirmed] = useState(0);
  const [name, setName] = useState("");
  const nameError = name.length > 0 && name.trim().length < 2 ? "नाम कम्तीमा २ अक्षरको हुनुपर्छ।" : undefined;

  return (
    <div className="flex flex-col gap-8">
      <Card>
        <CardHeader>
          <CardTitle>Buttons</CardTitle>
          <CardDescription>primary · secondary · outline · ghost · danger · sizes</CardDescription>
        </CardHeader>
        <div className="flex flex-wrap items-center gap-3">
          <Button>मुख्य कार्य</Button>
          <Button variant="secondary">दोस्रो</Button>
          <Button variant="outline">रूपरेखा</Button>
          <Button variant="ghost">हल्का</Button>
          <Button variant="danger">मेटाउनुहोस्</Button>
          <Button size="sm">सानो</Button>
          <Button size="lg">
            <Sparkles aria-hidden="true" /> ठूलो
          </Button>
          <Button size="icon" aria-label="सुन्नुहोस्">
            <Headphones aria-hidden="true" />
          </Button>
          <Button disabled>disabled (form pending)</Button>
        </div>
        <DisabledAction className="mt-5" badge="चरण ४ मा आउँदैछ" reason="DisabledAction: focusable, never acts, always explains why.">
          उपलब्ध नभएको कार्य
        </DisabledAction>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Korean / Nepali typography</CardTitle>
        </CardHeader>
        <KoreanDisplay>저는 네팔 사람입니다.</KoreanDisplay>
        <p className="text-ink-muted">म नेपाली हुँ। — संयुक्ताक्षर जाँच: क्ष, त्र, ज्ञ, द्ध, श्र, ह्र, र्‍य</p>
        <p>
          मिश्रित पङ्क्ति: <Ko>받침</Ko> भनेको अक्षरको तलको व्यञ्जन हो, जस्तै <Ko>닭, 읽다, 없어요</Ko>।
        </p>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Badges, notices, progress</CardTitle>
        </CardHeader>
        <div className="flex flex-wrap gap-2">
          <Badge>neutral</Badge>
          <Badge tone="accent">accent</Badge>
          <Badge tone="warm">डेमो</Badge>
          <Badge tone="success">प्रकाशित</Badge>
          <Badge tone="warning">समीक्षामा</Badge>
          <Badge tone="danger">पढ्न नसकिने</Badge>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Notice tone="info" title="जानकारी">सूचना सन्देश।</Notice>
          <Notice tone="success">सफल भयो।</Notice>
          <Notice tone="warning">ध्यान दिनुहोस्।</Notice>
          <Notice tone="danger">समस्या आयो।</Notice>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-6">
          <div className="w-64">
            <ProgressBar value={62} label="आजको लक्ष्य" valueText="१२ मध्ये ८ शब्द" />
          </div>
          <ProgressRing value={75} label="साप्ताहिक लक्ष्य" valueText="७५ प्रतिशत" tone="warm">
            ७५%
          </ProgressRing>
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tabs, dialogs</CardTitle>
        </CardHeader>
        <Tabs defaultValue="vocab">
          <TabsList aria-label="पाठका भागहरू">
            <TabsTrigger value="vocab">शब्दावली</TabsTrigger>
            <TabsTrigger value="grammar">व्याकरण</TabsTrigger>
            <TabsTrigger value="dialogue">संवाद</TabsTrigger>
          </TabsList>
          <TabsContent value="vocab">शब्दावली ट्याब</TabsContent>
          <TabsContent value="grammar">व्याकरण ट्याब</TabsContent>
          <TabsContent value="dialogue">संवाद ट्याब</TabsContent>
        </Tabs>
        <div className="mt-5 flex flex-wrap gap-3">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">संवाद खोल्नुहोस्</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogTitle>नमुना संवाद-बाकस</DialogTitle>
              <DialogDescription>Escape थिच्दा वा × थिच्दा बन्द हुन्छ।</DialogDescription>
              <DialogFooter>
                <DialogClose asChild>
                  <Button>ठीक छ</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <ConfirmDialog
            trigger={<Button variant="danger">पुष्टि आवश्यक कार्य</Button>}
            title="पक्का गर्ने?"
            description="यो पुष्टि-बाकस हो।"
            confirmLabel="पक्का गर्नुहोस्"
            tone="danger"
            onConfirm={() => setConfirmed((n) => n + 1)}
          />
          <span role="status" className="self-center text-sm text-ink-muted">
            confirmed: {confirmed}
          </span>
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Form controls</CardTitle>
        </CardHeader>
        <div className="grid gap-4 md:grid-cols-2">
          <Field id="g-name" label="नाम" hint="तपाईंलाई के भनेर बोलाऊँ?" error={nameError} required>
            <Input
              id="g-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={describedBy("g-name", { hint: true, error: nameError })}
            />
          </Field>
          <Field id="g-sector" label="क्षेत्र">
            <Select id="g-sector" defaultValue="manufacturing">
              <option value="manufacturing">उत्पादन</option>
              <option value="agriculture">कृषि तथा पशुपालन</option>
              <option value="construction">निर्माण</option>
            </Select>
          </Field>
          <Field id="g-note" label="टिप्पणी" className="md:col-span-2">
            <Textarea id="g-note" placeholder="यहाँ लेख्नुहोस्…" />
          </Field>
          <label className="flex items-center gap-3">
            <Checkbox defaultChecked /> अनुवाद देखाउनुहोस्
          </label>
          <SwitchField label="स्विच" hint="खोल्ने/बन्द गर्ने" checked={switchOn} onCheckedChange={setSwitchOn} />
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <EmptyState icon={<Sparkles />} title="अहिलेसम्म केही छैन" action={<Button>पहिलो कदम</Button>}>
          रिक्त अवस्थाले सधैं अर्को कदम बताउँछ।
        </EmptyState>
        <ErrorState title="केही गडबड भयो" code="त्रुटि सङ्केत: demo" action={<Button variant="outline">फेरि प्रयास</Button>}>
          त्रुटि अवस्था।
        </ErrorState>
      </div>
      <div className="flex flex-col gap-2" aria-busy="true">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-5 w-1/2" />
      </div>
    </div>
  );
}
