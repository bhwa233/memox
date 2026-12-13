'use client';

import React, { useEffect, useState } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import { Streamdown } from 'streamdown';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Conversation,
    ConversationContent,
    ConversationEmptyState,
    ConversationScrollButton,
} from '@/components/ai-elements/conversation';
import { Message, MessageContent } from '@/components/ai-elements/message';
import {
    Reasoning,
    ReasoningTrigger,
    ReasoningContent,
} from '@/components/ai-elements/reasoning';
import {
    Sources,
    SourcesTrigger,
    SourcesContent,
} from '@/components/ai-elements/sources';
import {
    PromptInput,
    PromptInputBody,
    PromptInputTextarea,
    PromptInputFooter,
    PromptInputSubmit,
    type PromptInputMessage,
} from '@/components/ai-elements/prompt-input';
import { Bot, MessageSquareText, Trash2, X } from 'lucide-react';

interface AISearchDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

interface ChatSource {
    id: string;
    preview: string;
    displayDate: string;
}

import { getScopeChips, openMemory, useScope } from '@/store/memory';
const STORAGE_KEY = 'memox-chat-messages';

function loadMessages(): UIMessage[] {
    if (typeof window === 'undefined') return [];
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

export function AISearchDialog({ open, onOpenChange }: AISearchDialogProps) {
    const [initialMessages] = useState<UIMessage[]>(loadMessages);

    const { messages, sendMessage, status, setMessages } = useChat({
        transport: new DefaultChatTransport({ api: '/api/ai/chat' }),
        messages: initialMessages,
    });

    // 持久化到 localStorage
    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
        } catch {
            // 忽略存储错误（隐私模式/超限）
        }
    }, [messages]);

    const isBusy = status === 'submitted' || status === 'streaming';

    const scope = useScope();
    const scopeChips = getScopeChips(scope);
    const handleSubmit = (message: PromptInputMessage) => {
        const text = message.text?.trim();
        if (!text || isBusy) return;
        sendMessage({ text }, {body: {scope}});
    };

    const handleClear = () => {
        setMessages([]);
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch {
            // ignore
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-4xl w-[94vw] h-[88dvh] flex flex-col p-0 gap-0 overflow-hidden">
                <DialogHeader className="border-b px-5 py-3.5 text-left space-y-2">
                    <div className="flex items-center justify-between gap-2">
                        <DialogTitle className="flex items-center gap-2 text-base font-semibold">
                            <MessageSquareText className="h-4 w-4 text-primary" />
                            AI 对话
                        </DialogTitle>
                        <div className="flex items-center gap-1">
                            {messages.length > 0 && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleClear}
                                    className="h-8 gap-1 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    清空对话
                                </Button>
                            )}
                            <DialogClose asChild>
                                <Button
                                    type="button"
                                    size="icon"
                                    variant="ghost"
                                    className="-mr-1 h-8 w-8 text-muted-foreground"
                                    aria-label="关闭"
                                >
                                    <X className="h-4 w-4" />
                                </Button>
                            </DialogClose>
                        </div>
                    </div>
                    <DialogDescription asChild>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            <span>上下文范围：</span>
                            {scopeChips.length > 0 ? (
                                scopeChips.map((chip) => (
                                    <Badge
                                        key={chip.key}
                                        variant="secondary"
                                        className="px-2 py-0 text-[11px] font-normal"
                                    >
                                        {chip.label}
                                    </Badge>
                                ))
                            ) : (
                                <Badge
                                    variant="outline"
                                    className="px-2 py-0 text-[11px] font-normal text-muted-foreground"
                                >
                                    全部笔记
                                </Badge>
                            )}
                        </div>
                    </DialogDescription>
                </DialogHeader>

                <Conversation className="flex-1 min-h-0">
                    <ConversationContent>
                        {messages.length === 0 && (
                            <ConversationEmptyState
                                icon={<Bot className="size-10" />}
                                title="你好！有什么可以帮你的？"
                                description="例如：我上次关于 AI 的想法是什么？"
                            />
                        )}

                        {messages.map((m, mIndex) => {
                            const sources = (m.parts || [])
                                .filter((p: any) => p.type === 'data-sources')
                                .flatMap((p: any) => (p.data as ChatSource[]) || []);

                            const textParts = (m.parts || []).filter(
                                (p: any) => p.type === 'text',
                            );

                            const reasoningText = (m.parts || [])
                                .filter((p: any) => p.type === 'reasoning')
                                .map((p: any) => p.text)
                                .join('');

                            // 最后一条助手消息、正在流式且尚无正文时，视为推理进行中
                            const isLastMessage = mIndex === messages.length - 1;
                            const reasoningStreaming =
                                isLastMessage &&
                                status === 'streaming' &&
                                textParts.length === 0;

                            return (
                                <Message from={m.role} key={m.id}>
                                    {m.role === 'assistant' && reasoningText && (
                                        <Reasoning
                                            className="w-full"
                                            isStreaming={reasoningStreaming}
                                        >
                                            <ReasoningTrigger />
                                            <ReasoningContent>{reasoningText}</ReasoningContent>
                                        </Reasoning>
                                    )}
                                    <MessageContent>
                                        {textParts.map((p: any, i: number) => (
                                            <Streamdown key={i}>{p.text}</Streamdown>
                                        ))}
                                    </MessageContent>

                                    {m.role === 'assistant' && sources.length > 0 && (
                                        <Sources>
                                            <SourcesTrigger count={sources.length} />
                                            <SourcesContent>
                                                {sources.map((s, i) => (
                                                    <button type="button" onClick={() => openMemory(s.id)}
                                                        key={s.id}
                                                        className="block w-full text-left rounded-md border bg-muted/30 p-2 text-xs text-muted-foreground hover:bg-muted"
                                                    >
                                                        <div className="mb-1 text-foreground/80">
                                                            📝 笔记 {i + 1} · {s.displayDate}
                                                        </div>
                                                        <div className="line-clamp-3">{s.preview}</div>
                                                    </button>
                                                ))}
                                            </SourcesContent>
                                        </Sources>
                                    )}
                                </Message>
                            );
                        })}
                    </ConversationContent>
                    <ConversationScrollButton />
                </Conversation>

                <div className="border-t p-4">
                    <PromptInput onSubmit={handleSubmit}>
                        <PromptInputBody>
                            <PromptInputTextarea placeholder="在这里输入你的问题..." />
                        </PromptInputBody>
                        <PromptInputFooter className="justify-end">
                            <PromptInputSubmit status={status} />
                        </PromptInputFooter>
                    </PromptInput>
                </div>
            </DialogContent>
        </Dialog>
    );
}
