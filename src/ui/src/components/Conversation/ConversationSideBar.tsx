// Copyright (C) 2024 Intel Corporation
// SPDX-License-Identifier: Apache-2.0

import { Title, ActionIcon, Box, Group, Collapse, Switch, Combobox, Input, InputBase, useCombobox } from "@mantine/core"

import contextStyles from "../../styles/components/context.module.scss"
import { useAppDispatch, useAppSelector } from "../../redux/store"
import { conversationSelector, deleteConversation, getConversationHistory, setSelectedConversationId, setSelectedCollection, deleteLocalConversation, newConversation, setMcpList } from "../../redux/Conversation/ConversationSlice"
import { userSelector } from "../../redux/User/userSlice"
import { useEffect, useState } from "react"
import { IconTrash, IconCaretDownFilled } from "@tabler/icons-react"
import { Tooltip, Button, Text} from '@mantine/core'
import { IconMessagePlus } from '@tabler/icons-react'

export interface ConversationContextProps {
    title: string
    historyOption: boolean
    setHistoryOption: any
}

export function ConversationSideBar({ title, historyOption, setHistoryOption }: ConversationContextProps) {
    const { conversations, selectedConversationId, collections, mcpList, selectedCollection, onGoingResult } = useAppSelector(conversationSelector)
    const { name } = useAppSelector(userSelector)
    const dispatch = useAppDispatch()
    const [ chatSetting, setChatSetting ] = useState(true);
    const [ collectionSetting, setCollectionSetting ] = useState(true);
    // const [ mcpSetting, setMcpSetting ] = useState(false);

    useEffect(() => {
        if (selectedConversationId != "") {
            dispatch(getConversationHistory({ user: name, conversationId: selectedConversationId }))
        }
    }, [selectedConversationId])

    // useEffect(() => {
    //     localStorage.removeItem('webSearchEnabled'); // 清除 localStorage
    //     dispatch(setWebSearch(false)); // 重置 Redux 状态
    //   }, [dispatch]);

    const handleDeleteConversation = (id: string) => {
        dispatch(deleteConversation({ user: name, conversationId: id }))
        dispatch(deleteLocalConversation(id))
    }

    const handleNewConversation = () => {
        dispatch(newConversation())
        setHistoryOption(false)
    }

    const conversationList = conversations?.map((curr) => (
        <div
            className={contextStyles.contextListItem}
            data-active={selectedConversationId === curr.id || undefined}
            onClick={(event) => {
                event.preventDefault()
                dispatch(setSelectedConversationId(curr.id))
                const selectedConversation = conversations.find(x=>x.id===curr.id)
                if ( selectedConversation !== undefined ) {
                    setHistoryOption(selectedConversation.current_prompt_only)
                }
            }}
            key={curr.id}
        >
            <div className={contextStyles.contextItemName} title={curr.first_query}>{curr.first_query}</div>
            {selectedConversationId === curr.id && (
                <ActionIcon onClick={() => handleDeleteConversation(curr.id)} size={30} variant="default">
                    <IconTrash />
                </ActionIcon>
            )}
        </div>
    ))

    const combobox = useCombobox({
        onDropdownClose: () => combobox.resetSelectedOption(),
      });

      const options = Object.entries(collections).map(([key, value]) => (
        <Combobox.Option value={key} key={value}>
          {key}
        </Combobox.Option>
    ));

    const handleToggle = (type: string) => {
        if (type === "collection") {
            setCollectionSetting(!collectionSetting)
        } else if (type === "chat") {
            setChatSetting(!chatSetting)
        }
    }
    
    // const mcpListWithMaps = mcpList.map(option => new Map(Object.entries(option)));
    return (
        <div className={contextStyles.contextWrapper}>
            <Title order={3} className={contextStyles.contextTitle}>
                {title}
            </Title>
            <div className={contextStyles.contextList}>{conversationList}</div>

            <div className={contextStyles.newConversationSettings}>
                <Tooltip label="New Conversation">
                <Button
                    onClick={handleNewConversation}
                    disabled={onGoingResult != ""}
                    variant="subtle" // remove border
                    className={contextStyles.newConversationSettings}
                >
                    Start a New Chat
                    <IconMessagePlus style={{ marginLeft: 8 }} />
                </Button>
                </Tooltip>
            </div>


            {/* 新增 Web Search 开关 */}
            <div className={contextStyles.contextSettings}>
                <Text size="lg" fw={500} mb="md">Tool Configuration</Text>
                {mcpList
                    .filter((option) => {
                    if (selectedCollection === "SKIP" || selectedCollection === "") {
                        return true; // 显示所有数据
                    } else {
                        return option.flag === "RAG"; // 过滤掉 flag !== "rag" 的数据
                    }
                    })
                    .map((option) => (
                    <Box key={option.tool_path} maw={400} mr="8px" mb="20px">
                        <Group justify="space-between" align="center" mb={5}>
                        <Text size="sm">{option.tool_name}</Text>
                        <Switch
                            checked={option.enabled}
                            onChange={() => {
                            dispatch(setMcpList(option.tool_path));
                            }}
                            color="blue"
                        />
                        </Group>
                    </Box>
                    ))}
                

                <Box maw={400} mr="8px" mb="20px">
                    <Group style={{ justifyContent: 'space-between', width: '100%' }} align="center" mb={5}>
                        <span className={contextStyles.configSubFont}>Knowledge Base</span>
                    </Group>

                    <div style={{ marginRight: "8px"}}>
                        <Combobox
                            store={combobox}
                            withinPortal={false}
                            onOptionSubmit={(val) => {
                                dispatch(setSelectedCollection(val));
                                // dispatch(setMcpList(val));
                                combobox.closeDropdown();
                            }}
                        >
                            <Combobox.Target>
                                <InputBase
                                    component="button"
                                    type="button"
                                    pointer
                                    rightSection={<Combobox.Chevron />}
                                    onClick={() => combobox.toggleDropdown()}
                                    rightSectionPointerEvents="none"
                                >
                                    { selectedCollection || <Input.Placeholder>Pick DataSet</Input.Placeholder>}
                                </InputBase>
                            </Combobox.Target>

                            <Combobox.Dropdown style={{ width: '12vw'}}>
                                <Combobox.Options>
                                    <Combobox.Option value="SKIP" key="SKIP">[&nbsp;SKIP&nbsp;]</Combobox.Option>
                                    {options}
                                </Combobox.Options>
                            </Combobox.Dropdown>
                        </Combobox>
                    </div>
                </Box>

                {/* use false to disable chat configuration, maybe need it again */}
                {false && (
                <Box maw={400} mr="8px" mb="20px">
                    <Group style={{ justifyContent: 'space-between', width: '100%' }} align="center" mb={5}>
                        <span className={contextStyles.configSubFont}>Chat Configuration</span>
                        <ActionIcon variant='light' onClick={() => handleToggle("chat")}>
                            <IconCaretDownFilled />
                        </ActionIcon>
                    </Group>

                    <Collapse in={chatSetting}>
                        <Switch
                            checked={historyOption}
                            label="Current Prompt Only"
                            onChange={(event) => {
                                setHistoryOption(event.currentTarget.checked)
                            }}
                        />
                    </Collapse>
                </Box>
                )}
            </div>
        </div>
    )
}
