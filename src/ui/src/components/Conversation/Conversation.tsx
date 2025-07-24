// Copyright (C) 2024 Intel Corporation
// SPDX-License-Identifier: Apache-2.0

import { KeyboardEventHandler, SyntheticEvent, useEffect, useRef, useState } from 'react'
import styleClasses from "./conversation.module.scss"
import { ActionIcon, Group, Textarea, Title, rem, Tooltip, Button, Text } from '@mantine/core'
import { IconArrowRight, IconFileText, IconSquare } from '@tabler/icons-react'
import { conversationSelector, doConversation, getCollections,getMcpList, getAllConversations, getCollectionQuestionList, setIsStreaming } from '../../redux/Conversation/ConversationSlice'
import { ConversationMessage } from '../Message/conversationMessage'
import { useAppDispatch, useAppSelector, clearConversationHistory } from '../../redux/store'
import { Message, MessageRole } from '../../redux/Conversation/Conversation'
import { getCurrentTimeStamp } from '../../common/util'
import { useDisclosure } from '@mantine/hooks'
import DataSource from './DataSource'
import { ConversationSideBar } from './ConversationSideBar'
import { userSelector } from '../../redux/User/userSlice'
import client from "../../common/client";
import { URL_FILE_DOWNLOAD } from '../../config'

type ConversationProps = {
  title:string
}

const Conversation = ({ title }: ConversationProps) => {
  const [prompt, setPrompt] = useState<string>("")
  const promptInputRef = useRef<HTMLTextAreaElement>(null)
  const [fileUploadOpened, { open: openFileUpload, close: closeFileUpload }] = useDisclosure(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const { conversations, onGoingResult, selectedConversationId, selectedConversationHistory, selectedCollection,mcpList, filesTraced, collectionQuestionList, isStreaming } = useAppSelector(conversationSelector)
  const dispatch = useAppDispatch();
  const { name } = useAppSelector(userSelector)
  const selectedConversation = conversations.find(x=>x.id===selectedConversationId)

  const scrollViewport = useRef<HTMLDivElement>(null)

  const toSend = "Enter"

  const strPlaceholder = import.meta.env.VITE_ASK_PLACEHOLDER

  // const systemPrompt: Message = {
  //   role: MessageRole.System,
  //   content: "You are helpful assistant. Please provide the answers formatted in Markdown and use the same language as the question.",
  // };

  // historyOption aims to control current_prompt_only, true means only current prompt, false means all history
  const [ historyOption, setHistoryOption ] = useState<boolean>(false);
  const [placeholder, setPlaceholder] = useState(strPlaceholder);
  const [showQuestionList, setShowQuestionList] = useState(false);
  const [questionList, setQuestionList] = useState<string[]>([]);
  const [selectedQuestions, setSelectedQuestions] = useState<string[]>([]);

  useEffect(() => {
    dispatch(getCollectionQuestionList(selectedCollection));
  },[selectedCollection]);

  useEffect(() => {
    setQuestionList(collectionQuestionList);
  },[collectionQuestionList]);

  useEffect(() => {
    const numOfShowingQuestions = 5;
    if (questionList.length <= numOfShowingQuestions) {
      // If questionList has 5 or fewer questions, use all of them without shuffling*
      setSelectedQuestions(questionList);
    } else {
      // If questionList has more than 5 questions, shuffle and pick 5 questions*
      let shuffledQuestions = [...questionList].sort(() => Math.random() - 0.5);
      setSelectedQuestions(shuffledQuestions.slice(0, numOfShowingQuestions));
    }
  }, [questionList, selectedConversationId]);

  useEffect(() => {
    // Define the function to be dispatched
    const dispatchFunction = () => {
        dispatch(getCollections(undefined));
    };

    // Get all dataset collections
    dispatch(getCollections(undefined))

    // Set up the interval
    const intervalId = setInterval(dispatchFunction, 5 * 60 * 1000); // 5 minutes in milliseconds

    // Clean up the interval on component unmount
    return () => clearInterval(intervalId);
  }, [dispatch]);

  useEffect(() => {
    // Define the function to be dispatched
    // const dispatchFunction = () => {
    //     dispatch(getMcpList(undefined));
    // };

    // Get all dataset collections
    dispatch(getMcpList(undefined))

    // Set up the interval
    // const intervalId = setInterval(dispatchFunction, 5 * 60 * 1000); // 5 minutes in milliseconds

    // Clean up the interval on component unmount
    // return () => clearInterval(intervalId);
  }, [dispatch]);

  const handleSubmit = () => {
    const userPrompt: Message = {
      role: MessageRole.User,
      content: prompt,
      time: getCurrentTimeStamp().toString()
    };
    let messages: Message[] = [];

    if (conversations.length > 0 && !historyOption) {
      messages = selectedConversationHistory
    }

    // Create new abort controller for this request
    abortControllerRef.current = new AbortController();
    dispatch(setIsStreaming(true));

    doConversation({
      conversationId: selectedConversationId,
      userPrompt,
      messages,
      historyOption,
      collectionName: selectedCollection,
      signal: abortControllerRef.current.signal,
      mcpList:mcpList
    })
    setPrompt("")
    setPlaceholder(strPlaceholder)
  }

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      dispatch(setIsStreaming(false));
      abortControllerRef.current = null;
    }
  }

  const scrollToBottom = () => {
    scrollViewport.current!.scrollTo({ top: scrollViewport.current!.scrollHeight })
  }

  useEffect(() => {
    // Disable get history conversation when use is set to 'Anonymous'
    if (name && name != "" && name != "Anonymous") {
      dispatch(getAllConversations({ user: name }))
    }
  }, [name]);

  

  useEffect(() => {
    scrollToBottom()
  }, [onGoingResult, selectedConversationHistory]);

  const handleKeyDown: KeyboardEventHandler = (event) => {
    if (!event.shiftKey && selectedCollection !== "" && event.key === toSend && prompt.trim() !== "") {
      // Prevent form submission when using IME (Input Method Editor)
      // This checks if the event is a compositionend event which happens when IME input is confirmed
      if (event.nativeEvent && event.nativeEvent.isComposing) {
        return;
      }

      event.preventDefault();
      handleSubmit()
      setTimeout(() => {
        setPrompt("")
        setPlaceholder(strPlaceholder)
      }, 1)
    }
  }

  const handleChange = (event: SyntheticEvent) => {
    event.preventDefault()
    setPrompt((event.target as HTMLTextAreaElement).value)
  }

  const handleQuestionClick = (question: string) => {
    setPlaceholder(question)
    setPrompt(question)
  }

  // cache reference files
  useEffect(() => {
      for ( let item of filesTraced) {
          if ( item.fileName === undefined )
            continue;
          let path = URL_FILE_DOWNLOAD + decodeURIComponent(item.filePath).trim();
          client.get(path);
      }
  }, [filesTraced])

  return (
    <div className={styleClasses.conversationWrapper}>
      {import.meta.env.VITE_FLAG_MINI === "no" && (
        <ConversationSideBar title={title} historyOption={historyOption} setHistoryOption={setHistoryOption}/>
      )}
      <div className={styleClasses.conversationContent}>
        <div className={styleClasses.conversationContentMessages}>
          <div className={styleClasses.conversationTitle}>
          <Title order={3} className={styleClasses.title}>{import.meta.env.VITE_CHAT_TITLE !== "" ? import.meta.env.VITE_CHAT_TITLE : (selectedConversation?.first_query || "")} </Title>
            <span className={styleClasses.spacer}></span>
            {import.meta.env.VITE_FLAG_MINI === "no" && (
              <Group>
                <Tooltip label="Find files">
                <ActionIcon onClick={openFileUpload} disabled={selectedCollection === ""} size={32} variant='default'>
                <IconFileText />
                </ActionIcon>
                </Tooltip>
              </Group>
            )}
            {import.meta.env.VITE_FLAG_MINI === "yes" && (
              <Button
                variant="subtle"
                size="xs"
                className={styleClasses.titleButton}
                onClick={() => {
                  console.log("clearConversationHistory")
                  clearConversationHistory(selectedConversationId)
                  // refresh the page
                  window.location.reload()
                }}
              >
                {import.meta.env.VITE_CLEAR_HISTORY_BUTTON_TEXT}
              </Button>
            )}
          </div>

          <div className={styleClasses.historyContainer} ref={scrollViewport}>
            {import.meta.env.VITE_FLAG_MINI === "no" && !(selectedConversation || selectedConversationHistory.length > 0) && (
              <div className={styleClasses.infoMessages}>
                <div className="Message">Start by selecting a <strong>Knowledge Base</strong> before asking questions, or selecting <em>[ SKIP ]</em> choice to send questions to LLM reference service without knowledge base augments.</div>
              </div>
            )}

            {questionList.length > 0 && (
              <>
                <Text onClick={() => setShowQuestionList(!showQuestionList)} className={styleClasses.faqText}>
                  {import.meta.env.VITE_FAQ_TEXT}
                </Text>
                <div className={`${styleClasses.displayQuestionList} ${showQuestionList? styleClasses.hideQuestionList: ''}`}>
                  {Array.isArray(selectedQuestions) && selectedQuestions.map((question, index) => (
                    <Button 
                      key={index} 
                      onClick={() => handleQuestionClick(question)} 
                      variant="light" 
                      color="blue" 
                      radius="md" 
                      style={{ margin: '5px' }}
                    >
                      {question}
                    </Button>
                  ))}
                </div>
              </>
            )}

            {selectedConversationHistory.map((message, index) => {
                return (
                  message.role !== MessageRole.System && 
                  <ConversationMessage
                   key={`${index}_ai`}
                   date={message.time ? +message.time * 1000 : getCurrentTimeStamp()}
                   human={message.role == MessageRole.User}
                   message={message.content}
                   onGoingState=""
                   current_references={message.current_references}
                   history_index={index}
                  />
                )
            })}

            {onGoingResult && (
              <ConversationMessage
                key={`ongoing_ai`}
                date={Date.now()}
                human={false}
                message={onGoingResult}
                onGoingState={onGoingResult}
                history_index={-1}
              />
            )}
          </div>

          <div className={styleClasses.conversationActions}>
            <Textarea
              radius="xl"
              size="md"
              placeholder={placeholder}
              ref={promptInputRef}
              onKeyDown={handleKeyDown}
              onChange={handleChange}
              value={prompt}
              rightSectionWidth={42}
              rightSection={
                <ActionIcon
                  onClick={isStreaming ? handleStop : handleSubmit}
                  size={32}
                  radius="xl"
                  variant="filled"
                  disabled={selectedCollection == "" || (!isStreaming && !prompt.trim())}
                >
                  {isStreaming ? (
                    <IconSquare style={{ width: rem(18), height: rem(18) }} stroke={1.5} />
                  ) : (
                    <IconArrowRight style={{ width: rem(18), height: rem(18) }} stroke={1.5} />
                  )}
                </ActionIcon>
              }
            // {...props}
            />
          </div>
        </div>
      </div>

      {import.meta.env.VITE_FLAG_MINI === "no" && (
        <DataSource opened={fileUploadOpened} onClose={closeFileUpload} collection={selectedCollection} />
      )}
    </div >
  )
}
export default Conversation;
